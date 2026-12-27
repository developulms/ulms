import { timingSafeEqual } from "node:crypto";
import { types as utilTypes } from "node:util";
import { BadRequestException, ConflictException, ForbiddenException } from "@nestjs/common";

const ID=/^[A-Za-z0-9][A-Za-z0-9._:@/-]{0,127}$/;
const SCOPE=/^[a-z][a-z0-9]*(?:[._:-][a-z0-9]+){0,7}$/;
const HASH=/^[a-f0-9]{64}$/;
const IDEMPOTENCY=/^[A-Za-z0-9][A-Za-z0-9._:-]{7,127}$/;
const PREFIX=/^ulms_(live|test)_[A-Za-z0-9]{6,16}$/;
const ENVIRONMENTS=new Set(["development","staging","production"]);

export type ApiCredentialEnvironment="development"|"staging"|"production";
export interface ApiCredentialRecord {
  readonly tenantId:string|null;readonly credentialId:string;readonly ownerId:string;readonly keyPrefix:string;readonly credentialHash:string;
  readonly environment:ApiCredentialEnvironment;readonly scopes:readonly string[];readonly quota:Readonly<{requests:number;windowSeconds:number}>;
  readonly idempotencyKey:string;readonly issuedAt:string;readonly expiresAt:string;readonly status:"active"|"revoked";
  readonly version:number;readonly createdBy:string;readonly createdAt:string;readonly revokedAt?:string;readonly revokedBy?:string;readonly revocationReason?:string;
}
export interface ApiCredentialDecision {readonly allowed:boolean;readonly reason:"allowed"|"invalid_credential"|"revoked"|"not_yet_valid"|"expired"|"scope_denied"|"tenant_denied"|"environment_denied"|"quota_exceeded";readonly remaining:number;readonly windowResetsAt:string|null;}
function fail(message:string):never{throw new BadRequestException(message);}
function strictRecord(value:unknown,allowed:readonly string[],required:readonly string[],field:string):Record<string,unknown>{
 if(typeof value!=="object"||value===null||Array.isArray(value)||utilTypes.isProxy(value))fail(field+" must be a plain object.");
 try{
  const proto=Object.getPrototypeOf(value);if(proto!==Object.prototype&&proto!==null)fail(field+" must be a plain object.");
  const snapshot:Record<string,unknown>=Object.create(null) as Record<string,unknown>;
  const keys=Reflect.ownKeys(value);if(keys.some(k=>typeof k!=="string"||!allowed.includes(k)))fail(field+" contains unsupported fields.");
  for(const key of keys as string[]){const d=Object.getOwnPropertyDescriptor(value,key);if(!d||d.enumerable!==true||!("value" in d))fail(field+" must contain only enumerable data properties.");snapshot[key]=d.value;}
  for(const key of required)if(!Object.prototype.hasOwnProperty.call(snapshot,key))fail(field+"."+key+" is required.");
  return snapshot;
 }catch(error){if(error instanceof BadRequestException||error instanceof ConflictException||error instanceof ForbiddenException)throw error;fail(field+" could not be safely inspected.");}
}
function identifier(v:unknown,field:string):string{if(typeof v!=="string"||!ID.test(v)||v.trim()!==v)fail(field+" must be a valid identifier.");return v;}
function instant(v:unknown,field:string):string{if(typeof v!=="string"||v.length>40)fail(field+" must be a canonical UTC ISO timestamp.");const d=new Date(v);if(!Number.isFinite(d.getTime())||d.toISOString()!==v)fail(field+" must be a canonical UTC ISO timestamp.");return v;}
function positive(v:unknown,field:string,min:number,max:number):number{if(typeof v!=="number"||!Number.isSafeInteger(v)||v<min||v>max)fail(field+" must be a safe integer between "+min+" and "+max+".");return v;}
function strictStringArray(value:unknown,field:string,min:number,max:number,pattern:RegExp):string[]{
 if(!Array.isArray(value)||utilTypes.isProxy(value)||Object.getPrototypeOf(value)!==Array.prototype||value.length<min||value.length>max)fail(field+" must be a bounded array.");
 const keys=Reflect.ownKeys(value);if(keys.length!==value.length+1||!keys.includes("length"))fail(field+" must be dense and contain no extra properties.");
 const values:string[]=[];
 for(let index=0;index<value.length;index++){
  const descriptor=Object.getOwnPropertyDescriptor(value,String(index));
  if(!descriptor||descriptor.enumerable!==true||!("value" in descriptor))fail(field+" cannot contain holes or accessor properties.");
  const item=descriptor.value;
  if(typeof item!=="string"||!pattern.test(item))fail(field+" contains an invalid value.");
  values.push(item);
 }
 if(new Set(values).size!==values.length)fail(field+" must not contain duplicates.");
 return values;
}
function registeredScopeSet(value:unknown):Set<string>{
 return new Set(strictStringArray(value,"registered API scopes",1,200,SCOPE));
}
function trustedActor(value:unknown,permission:string){const a=strictRecord(value,["actorId","permission","scope"],["actorId","permission","scope"],"trusted actor");if(a.permission!==permission||(a.scope!=="platform"&&a.scope!=="tenant"))throw new ForbiddenException("Trusted actor lacks the required developer credential permission.");return {actorId:identifier(a.actorId,"actorId"),scope:a.scope};}
function assertScope(value:unknown,tenantId:string|null,actorScope:string){
 const s=strictRecord(value,["kind","tenantId"],["kind","tenantId"],"credential scope");
 if(s.kind==="tenant"){const id=identifier(s.tenantId,"scope.tenantId");if(!tenantId||id!==tenantId||actorScope!=="tenant")throw new ForbiddenException("Tenant API credentials must remain inside the trusted tenant scope.");return id;}
 if(s.kind==="platform"){if(s.tenantId!==null||tenantId!==null||actorScope!=="platform")throw new ForbiddenException("Platform API credentials require trusted platform scope.");return null;}
 fail("Credential scope kind is unsupported.");
}

/** Creates credential metadata only. The raw secret must be generated once outside this policy and never persisted. */
export function createApiCredentialRecord(input:unknown,trustedTenantId:unknown,trustedActorContext:unknown,registeredScopes:unknown):ApiCredentialRecord{
 const allowedScopes=registeredScopeSet(registeredScopes);
 const actor=trustedActor(trustedActorContext,"developer.api_credential.manage");
 const tenantId=trustedTenantId===null?null:identifier(trustedTenantId,"trustedTenantId");
 const source=strictRecord(input,["credentialId","ownerId","scope","environment","keyPrefix","credentialHash","scopes","quota","idempotencyKey","issuedAt","expiresAt"],
  ["credentialId","ownerId","scope","environment","keyPrefix","credentialHash","scopes","quota","idempotencyKey","issuedAt","expiresAt"],"API credential");
 const credentialId=identifier(source.credentialId,"credentialId"),ownerId=identifier(source.ownerId,"ownerId");
 const resolvedTenantId=assertScope(source.scope,tenantId,actor.scope);
 if(typeof source.environment!=="string"||!ENVIRONMENTS.has(source.environment))fail("Credential environment is invalid.");
 if(typeof source.keyPrefix!=="string"||!PREFIX.test(source.keyPrefix)||((source.environment==="production")!==(source.keyPrefix.startsWith("ulms_live_"))))fail("Credential prefix must be a non-secret environment-matched prefix.");
 if(typeof source.credentialHash!=="string"||!HASH.test(source.credentialHash))fail("Credential hash must be a lowercase SHA-256 digest.");
 const scopes=strictStringArray(source.scopes,"credential scopes",1,30,SCOPE);
 if(scopes.some(scope=>!allowedScopes.has(scope)))fail("Credential scopes must be selected from the trusted registered API scope catalogue.");
 const quota=strictRecord(source.quota,["requests","windowSeconds"],["requests","windowSeconds"],"quota");
 const requests=positive(quota.requests,"quota.requests",1,100000),windowSeconds=positive(quota.windowSeconds,"quota.windowSeconds",1,86400);
 if(typeof source.idempotencyKey!=="string"||!IDEMPOTENCY.test(source.idempotencyKey))fail("A valid credential idempotency key is required.");
 const issuedAt=instant(source.issuedAt,"issuedAt"),expiresAt=instant(source.expiresAt,"expiresAt");
 const lifetime=Date.parse(expiresAt)-Date.parse(issuedAt);if(lifetime<=0||lifetime>366*86400000)fail("Credential lifetime must be positive and no longer than 366 days.");
 return Object.freeze({tenantId:resolvedTenantId,credentialId,ownerId,keyPrefix:source.keyPrefix,credentialHash:source.credentialHash,environment:source.environment as ApiCredentialEnvironment,scopes:Object.freeze(scopes),quota:Object.freeze({requests,windowSeconds}),idempotencyKey:source.idempotencyKey,issuedAt,expiresAt,status:"active",version:1,createdBy:actor.actorId,createdAt:issuedAt});
}

function validatedCredentialRecord(value:unknown):ApiCredentialRecord {
 const r=strictRecord(value,["tenantId","credentialId","ownerId","keyPrefix","credentialHash","environment","scopes","quota","idempotencyKey","issuedAt","expiresAt","status","version","createdBy","createdAt","revokedAt","revokedBy","revocationReason"],
  ["tenantId","credentialId","ownerId","keyPrefix","credentialHash","environment","scopes","quota","idempotencyKey","issuedAt","expiresAt","status","version","createdBy","createdAt"],"credential record");
 if(r.tenantId!==null)identifier(r.tenantId,"credential.tenantId");
 identifier(r.credentialId,"credential.credentialId");identifier(r.ownerId,"credential.ownerId");identifier(r.createdBy,"credential.createdBy");
 if(typeof r.environment!=="string"||!ENVIRONMENTS.has(r.environment))fail("Stored credential environment is invalid.");
 if(typeof r.keyPrefix!=="string"||!PREFIX.test(r.keyPrefix)||((r.environment==="production")!==(r.keyPrefix.startsWith("ulms_live_"))))fail("Stored credential prefix and environment do not match.");
 if(typeof r.credentialHash!=="string"||!HASH.test(r.credentialHash))fail("Stored credential digest is invalid.");
 const scopes=strictStringArray(r.scopes,"stored credential scopes",1,30,SCOPE);
 const quota=strictRecord(r.quota,["requests","windowSeconds"],["requests","windowSeconds"],"credential quota");
 const quotaRequests=positive(quota.requests,"quota.requests",1,100000);const quotaWindowSeconds=positive(quota.windowSeconds,"quota.windowSeconds",1,86400);
 if(typeof r.idempotencyKey!=="string"||!IDEMPOTENCY.test(r.idempotencyKey))fail("Stored credential idempotency key is invalid.");
 const issuedAt=instant(r.issuedAt,"credential.issuedAt"),expiresAt=instant(r.expiresAt,"credential.expiresAt");
 const lifetime=Date.parse(expiresAt)-Date.parse(issuedAt);if(lifetime<=0||lifetime>366*86400000)fail("Stored credential lifetime is invalid.");
 instant(r.createdAt,"credential.createdAt");positive(r.version,"credential.version",1,Number.MAX_SAFE_INTEGER);
 if(r.status!=="active"&&r.status!=="revoked")fail("Stored credential status is invalid.");
 const hasRevocation=["revokedAt","revokedBy","revocationReason"].some(k=>Object.prototype.hasOwnProperty.call(r,k));
 if(r.status==="active"&&hasRevocation)fail("Active credential cannot contain revocation metadata.");
 if(r.status==="revoked"){
  if(!Object.prototype.hasOwnProperty.call(r,"revokedAt")||!Object.prototype.hasOwnProperty.call(r,"revokedBy")||!Object.prototype.hasOwnProperty.call(r,"revocationReason"))fail("Revoked credential requires complete revocation metadata.");
  const revokedAt=instant(r.revokedAt,"credential.revokedAt");if(Date.parse(revokedAt)<Date.parse(issuedAt))fail("Credential revocation cannot predate issuance.");
  identifier(r.revokedBy,"credential.revokedBy");
  if(typeof r.revocationReason!=="string"||r.revocationReason.trim()!==r.revocationReason||r.revocationReason.length<10||r.revocationReason.length>500)fail("Stored credential revocation reason is invalid.");
 }
 return Object.freeze({...r,scopes:Object.freeze(scopes),quota:Object.freeze({requests:quotaRequests,windowSeconds:quotaWindowSeconds})}) as ApiCredentialRecord;
}

/** Evaluates one request against trusted route context and a quota snapshot; storage must atomically reserve quota before execution. */
export function evaluateApiCredentialUse(recordValue:unknown,trustedRequestContext:unknown,presentedCredentialHash:unknown,usageSnapshot:unknown,registeredScopes:unknown):ApiCredentialDecision{
 const allowedScopes=registeredScopeSet(registeredScopes);
 const r=validatedCredentialRecord(recordValue);
 if(r.scopes.some(scope=>!allowedScopes.has(scope)))return Object.freeze({allowed:false,reason:"scope_denied",remaining:0,windowResetsAt:null});
 const context=strictRecord(trustedRequestContext,["tenantId","environment","requestedScope","platformAccess","now"],["tenantId","environment","requestedScope","platformAccess","now"],"trusted request context");
 const now=instant(context.now,"request.now"),requestedScope=typeof context.requestedScope==="string"&&SCOPE.test(context.requestedScope)?context.requestedScope:fail("Requested scope is invalid.");
 if(context.tenantId!==null)identifier(context.tenantId,"request.tenantId");
 if(typeof context.environment!=="string"||!ENVIRONMENTS.has(context.environment))fail("Request environment is invalid.");
 if(typeof context.platformAccess!=="boolean")fail("Trusted platform-access flag must be boolean.");
 if(typeof r.credentialHash!=="string"||!HASH.test(r.credentialHash)||typeof presentedCredentialHash!=="string"||!HASH.test(presentedCredentialHash))return Object.freeze({allowed:false,reason:"invalid_credential",remaining:0,windowResetsAt:null});
 const a=Buffer.from(r.credentialHash,"hex"),b=Buffer.from(presentedCredentialHash,"hex");
 if(a.length!==b.length||!timingSafeEqual(a,b))return Object.freeze({allowed:false,reason:"invalid_credential",remaining:0,windowResetsAt:null});
 if(r.status!=="active")return Object.freeze({allowed:false,reason:"revoked",remaining:0,windowResetsAt:null});
 const issuedAt=instant(r.issuedAt,"credential.issuedAt"),expiresAt=instant(r.expiresAt,"credential.expiresAt");
 if(Date.parse(now)<Date.parse(issuedAt))return Object.freeze({allowed:false,reason:"not_yet_valid",remaining:0,windowResetsAt:null});
 if(Date.parse(now)>=Date.parse(expiresAt))return Object.freeze({allowed:false,reason:"expired",remaining:0,windowResetsAt:null});
 if(r.environment!==context.environment)return Object.freeze({allowed:false,reason:"environment_denied",remaining:0,windowResetsAt:null});
 if(r.tenantId===null){if(context.tenantId!==null||context.platformAccess!==true)return Object.freeze({allowed:false,reason:"tenant_denied",remaining:0,windowResetsAt:null});}
 else if(typeof context.tenantId!=="string"||context.tenantId!==r.tenantId||context.platformAccess===true)return Object.freeze({allowed:false,reason:"tenant_denied",remaining:0,windowResetsAt:null});
 if(!allowedScopes.has(requestedScope)||!r.scopes.includes(requestedScope))return Object.freeze({allowed:false,reason:"scope_denied",remaining:0,windowResetsAt:null});
 const q=strictRecord(r.quota,["requests","windowSeconds"],["requests","windowSeconds"],"credential quota");
 const limit=positive(q.requests,"quota.requests",1,100000),windowSeconds=positive(q.windowSeconds,"quota.windowSeconds",1,86400);
 const usage=strictRecord(usageSnapshot,["windowStartedAt","requestsUsed"],["windowStartedAt","requestsUsed"],"quota usage");
 const windowStartedAt=instant(usage.windowStartedAt,"usage.windowStartedAt"),requestsUsed=positive(usage.requestsUsed,"usage.requestsUsed",0,Number.MAX_SAFE_INTEGER);
 if(Date.parse(windowStartedAt)>Date.parse(now))throw new ConflictException("Quota window begins after the trusted request time.");
 const windowMs=windowSeconds*1000,elapsed=Date.parse(now)-Date.parse(windowStartedAt);
 const windowIndex=Math.floor(elapsed/windowMs);
 if(!Number.isSafeInteger(windowIndex))throw new ConflictException("Quota window index is outside the supported range.");
 const resetDate=new Date(Date.parse(windowStartedAt)+(windowIndex+1)*windowMs);
 if(!Number.isFinite(resetDate.getTime()))throw new ConflictException("Quota reset time is outside the supported date range.");
 const resetAt=resetDate.toISOString();
 const used=windowIndex===0?requestsUsed:0;
 if(used>=limit)return Object.freeze({allowed:false,reason:"quota_exceeded",remaining:0,windowResetsAt:resetAt});
 return Object.freeze({allowed:true,reason:"allowed",remaining:limit-used-1,windowResetsAt:resetAt});
}

/** Revokes a credential with optimistic versioning and an attributable reason. */
export function revokeApiCredential(currentValue:unknown,trustedTenantId:unknown,trustedActorContext:unknown,input:unknown):ApiCredentialRecord{
 const actor=trustedActor(trustedActorContext,"developer.api_credential.revoke");
 const current=validatedCredentialRecord(currentValue);
 const tenantId=trustedTenantId===null?null:identifier(trustedTenantId,"trustedTenantId");
 if(current.tenantId!==tenantId||(tenantId===null&&actor.scope!=="platform")||(tenantId!==null&&actor.scope!=="tenant"))throw new ForbiddenException("Credential revocation is outside the trusted scope.");
 if(current.status!=="active")throw new ConflictException("Only active credentials can be revoked.");
 const source=strictRecord(input,["expectedVersion","revokedAt","reason"],["expectedVersion","revokedAt","reason"],"credential revocation");
 const expected=positive(source.expectedVersion,"expectedVersion",1,Number.MAX_SAFE_INTEGER);
 if(expected!==current.version)throw new ConflictException("Credential version is stale.");
 if(expected===Number.MAX_SAFE_INTEGER)throw new ConflictException("Credential version cannot be incremented safely.");
 const revokedAt=instant(source.revokedAt,"revokedAt");
 if(Date.parse(revokedAt)<Date.parse(current.issuedAt))fail("Credential revocation cannot predate issuance.");
 if(typeof source.reason!=="string"||source.reason.trim()!==source.reason||source.reason.length<10||source.reason.length>500)fail("Revocation reason must be 10–500 characters of trimmed text.");
 return Object.freeze({...current,status:"revoked",version:expected+1,revokedAt,revokedBy:actor.actorId,revocationReason:source.reason}) as ApiCredentialRecord;
}
