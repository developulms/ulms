const ID=/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const KEY=/^[A-Z][A-Z0-9_]{1,127}$/;
const SECRET_REF=/^secret:\/\/[A-Za-z0-9][A-Za-z0-9._/-]*$/;
const SENSITIVE=/(SECRET|TOKEN|PASSWORD|PRIVATE.?KEY|API.?KEY|CREDENTIAL|SIGNING.?KEY)/i;
const ENVIRONMENTS=new Set(["development","preview","production"]);
const FIELDS=["configSetId","revisionId","revision","scope","environment","vercelTeamRef","vercelProjectRef","actorId","approverId","approvedAt","changedAt","reason","values"];
function fail():never{throw new Error("Platform configuration revision is invalid.");}
function record(value:unknown,allowed:readonly string[]):Record<string,unknown>{
 try{
  if(!value||typeof value!=="object"||Array.isArray(value))return fail();
  const proto=Object.getPrototypeOf(value);if(proto!==Object.prototype&&proto!==null)return fail();
  const keys=Reflect.ownKeys(value);if(keys.some(k=>typeof k!=="string"||!allowed.includes(k)))return fail();
  const out:Record<string,unknown>=Object.create(null) as Record<string,unknown>;
  for(const key of keys as string[]){const d=Object.getOwnPropertyDescriptor(value,key);if(!d||!d.enumerable||!Object.prototype.hasOwnProperty.call(d,"value"))return fail();out[key]=d.value;}
  return out;
 }catch{return fail();}
}
function array(value:unknown):unknown[]{
 try{if(!Array.isArray(value)||Object.getPrototypeOf(value)!==Array.prototype)return fail();
  const keys=Reflect.ownKeys(value),length=value.length;if(length>100)return fail();if(keys.some(k=>k!=="length"&&(typeof k!=="string"||!/^(0|[1-9]\d*)$/.test(k))))return fail();
  const out:unknown[]=[];for(let i=0;i<length;i++){const d=Object.getOwnPropertyDescriptor(value,String(i));if(!d||!d.enumerable||!Object.prototype.hasOwnProperty.call(d,"value"))return fail();out.push(d.value);}
  if(keys.length!==length+1)return fail();return out;
 }catch{return fail();}
}
function canonicalDate(v:unknown):v is string{if(typeof v!=="string"||!Number.isFinite(Date.parse(v)))return false;try{return new Date(v).toISOString()===v;}catch{return false;}}
function validScope(v:unknown){const s=record(v,["kind","tenantId"]);return(s.kind==="platform"&&s.tenantId===null)||(s.kind==="tenant"&&typeof s.tenantId==="string"&&ID.test(s.tenantId));}
export type PlatformConfigValue=Readonly<{key:string;kind:"public";value:string|number|boolean}>|Readonly<{key:string;kind:"secret-reference";secretReference:string}>;
export interface PlatformConfigRevisionInput{
 readonly configSetId:string;readonly revisionId:string;readonly revision:number;
 readonly scope:{readonly kind:"platform"|"tenant";readonly tenantId:string|null};
 readonly environment:"development"|"preview"|"production";readonly vercelTeamRef:string;readonly vercelProjectRef:string;
 readonly actorId:string;readonly approverId?:string;readonly approvedAt?:string;readonly changedAt:string;readonly reason:string;readonly values:readonly PlatformConfigValue[];
}
export function createPlatformConfigRevision(input:PlatformConfigRevisionInput,now:Date=new Date()){
 const s=record(input,FIELDS),scope=record(s.scope,["kind","tenantId"]);
 if(!ID.test(String(s.configSetId))||!ID.test(String(s.revisionId))||!Number.isSafeInteger(s.revision)||(s.revision as number)<1||
  !validScope(scope)||!ENVIRONMENTS.has(String(s.environment))||typeof s.vercelTeamRef!=="string"||!ID.test(s.vercelTeamRef)||
  typeof s.vercelProjectRef!=="string"||!ID.test(s.vercelProjectRef)||typeof s.actorId!=="string"||!ID.test(s.actorId)||
  !(s.approverId===undefined||(typeof s.approverId==="string"&&ID.test(s.approverId)))||
  !(s.approvedAt===undefined||canonicalDate(s.approvedAt))||!canonicalDate(s.changedAt)||
  !(now instanceof Date)||!Number.isFinite(now.getTime())||Date.parse(s.changedAt)>now.getTime()+300000||
  typeof s.reason!=="string"||s.reason.trim().length<10||s.reason.trim().length>500)fail();
 const entries=array(s.values);if(entries.length<1||entries.length>100)fail();
 if(s.environment==="production"&&(!s.approverId||s.approverId===s.actorId||!s.approvedAt||
  Date.parse(s.approvedAt as string)>now.getTime()||Date.parse(s.approvedAt as string)<Date.parse(s.changedAt as string)))fail();
 const seen=new Set<string>();
 const values=entries.map(raw=>{const e=record(raw,["key","kind","value","secretReference"]);
  if(typeof e.key!=="string"||!KEY.test(e.key)||seen.has(e.key))fail();seen.add(e.key);
  if(e.kind==="public"){
   if(SENSITIVE.test(e.key)||!("value"in e)||"secretReference"in e||
    !(typeof e.value==="string"&&e.value.length<=2048||typeof e.value==="number"&&Number.isFinite(e.value)||typeof e.value==="boolean"))fail();
   return Object.freeze({key:e.key,kind:"public" as const,value:e.value});
  }
  if(e.kind==="secret-reference"&&typeof e.secretReference==="string"&&SECRET_REF.test(e.secretReference)&&!e.secretReference.includes("..")&&!("value"in e))
   return Object.freeze({key:e.key,kind:"secret-reference" as const,secretReference:e.secretReference});
  return fail();
 });
 return Object.freeze({configSetId:s.configSetId as string,revisionId:s.revisionId as string,revision:s.revision as number,
  scope:Object.freeze({kind:scope.kind as "platform"|"tenant",tenantId:scope.tenantId as string|null}),
  environment:s.environment as "development"|"preview"|"production",vercelTeamRef:s.vercelTeamRef as string,vercelProjectRef:s.vercelProjectRef as string,
  actorId:s.actorId as string,...(s.approverId===undefined?{}:{approverId:s.approverId as string}),
  ...(s.approvedAt===undefined?{}:{approvedAt:s.approvedAt as string}),changedAt:s.changedAt as string,reason:s.reason as string,values:Object.freeze(values)});
}
/** Returns a safe deployment intent. Secret material is never accepted or emitted. */
export function evaluatePlatformConfigPublication(input:PlatformConfigRevisionInput,now:Date=new Date()){
 let raw:Record<string,unknown>;
 try{raw=record(input,FIELDS);}catch{return Object.freeze({allowed:false as const,reason:"INVALID_REVISION" as const});}
 if(raw.environment==="production"&&(!raw.approverId||raw.approverId===raw.actorId||!raw.approvedAt))
  return Object.freeze({allowed:false as const,reason:"APPROVAL_REQUIRED" as const});
 let revision;try{revision=createPlatformConfigRevision(input,now);}catch{return Object.freeze({allowed:false as const,reason:"INVALID_REVISION" as const});}
 if(revision.environment==="production"&&(!revision.approverId||revision.approverId===revision.actorId||!revision.approvedAt))
  return Object.freeze({allowed:false as const,reason:"APPROVAL_REQUIRED" as const});
 return Object.freeze({allowed:true as const,reason:"CONFIGURATION_POLICY_VALIDATED" as const,syncIntent:Object.freeze({
  configSetId:revision.configSetId,revisionId:revision.revisionId,revision:revision.revision,scope:Object.freeze({...revision.scope}),
  environment:revision.environment,vercelTeamRef:revision.vercelTeamRef,vercelProjectRef:revision.vercelProjectRef,
  actorId:revision.actorId,approverId:revision.approverId??null,changedAt:revision.changedAt,approvedAt:revision.approvedAt??null,
  keys:Object.freeze(revision.values.map(v=>v.key)),containsSecretReferences:revision.values.some(v=>v.kind==="secret-reference"),values:revision.values})});
}
