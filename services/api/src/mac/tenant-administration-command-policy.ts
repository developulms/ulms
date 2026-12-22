import { BadRequestException } from "@nestjs/common";

const IDENTIFIER=/^[A-Za-z0-9][A-Za-z0-9._:@/-]{0,127}$/;
const IDEMPOTENCY=/^[A-Za-z0-9][A-Za-z0-9._:-]{7,127}$/;
const ACTIONS=new Set(["provision","suspend","reactivate","deactivate","archive"]);
const MAX_COMMAND_TTL_MS=10*60*1000;
const MAX_MFA_AGE_MS=5*60*1000;
export type TenantAdministrationAction="provision"|"suspend"|"reactivate"|"deactivate"|"archive";
export interface TenantAdministrationCommand {
  readonly commandId:string;
  readonly targetTenantId:string;
  readonly action:TenantAdministrationAction;
  readonly expectedVersion:number;
  readonly reason:string;
  readonly idempotencyKey:string;
  readonly requestedBy:string;
  readonly platformAdminGrantId:string;
  readonly sessionId:string;
  readonly mfaAssurance:"phishing-resistant";
  readonly mfaVerifiedAt:string;
  readonly requestedAt:string;
  readonly expiresAt:string;
  readonly approvalId:string;
  readonly approvedBy:string;
  readonly approverGrantId:string;
  readonly approverMfaAssurance:"phishing-resistant";
  readonly approverMfaVerifiedAt:string;
  readonly approvedAt:string;
  readonly approvalReason:string;
  readonly status:"authorized";
}
function fail(message:string):never{throw new BadRequestException(message);}
function strictRecord(value:unknown,allowed:readonly string[],required:readonly string[],field:string):Record<string,unknown>{
  if(typeof value!=="object"||value===null||Array.isArray(value))fail(field+" must be a plain object.");
  const prototype=Object.getPrototypeOf(value);
  if(prototype!==Object.prototype&&prototype!==null)fail(field+" must be a plain object.");
  const keys=Reflect.ownKeys(value);
  if(keys.some(key=>typeof key!=="string"||!allowed.includes(key)))fail(field+" contains unsupported fields.");
  for(const key of keys){const descriptor=Object.getOwnPropertyDescriptor(value,key);if(!descriptor||!("value" in descriptor))fail(field+" cannot contain accessor properties.");}
  for(const key of required)if(!Object.prototype.hasOwnProperty.call(value,key))fail(field+"."+key+" is required.");
  return value as Record<string,unknown>;
}
function identifier(value:unknown,field:string):string{if(typeof value!=="string"||!IDENTIFIER.test(value)||value.trim()!==value)fail(field+" must be a valid identifier.");return value;}
function timestamp(value:unknown,field:string):string{if(typeof value!=="string"||value.length>40)fail(field+" must be a canonical UTC ISO timestamp.");const d=new Date(value);if(!Number.isFinite(d.getTime())||d.toISOString()!==value)fail(field+" must be a canonical UTC ISO timestamp.");return value;}
function reason(value:unknown,field:string):string{if(typeof value!=="string"||value.trim()!==value||value.length<10||value.length>500)fail(field+" must be 10–500 characters of trimmed text.");return value;}

/** Creates an approved MAC tenant command envelope. The caller must resolve IAM-005 grant and signed MFA claims before invoking this pure policy. */
export function authorizeTenantAdministrationCommand(input:unknown,trustedActorContext:unknown,approvalEvidence:unknown):TenantAdministrationCommand{
  const actor=strictRecord(trustedActorContext,
    ["actorId","scope","permission","platformAdminGrantId","sessionId","mfaAssurance","mfaVerifiedAt"],
    ["actorId","scope","permission","platformAdminGrantId","sessionId","mfaAssurance","mfaVerifiedAt"],
    "trusted platform actor");
  if(actor.scope!=="platform"||actor.permission!=="tenant.manage")fail("A platform-scoped tenant-management grant is required.");
  if(actor.mfaAssurance!=="phishing-resistant")fail("Tenant administration requires fresh phishing-resistant MFA.");
  const actorId=identifier(actor.actorId,"actorId"),platformAdminGrantId=identifier(actor.platformAdminGrantId,"platformAdminGrantId"),sessionId=identifier(actor.sessionId,"sessionId");
  const source=strictRecord(input,
    ["commandId","targetTenantId","action","expectedVersion","reason","idempotencyKey","requestedAt","expiresAt"],
    ["commandId","targetTenantId","action","expectedVersion","reason","idempotencyKey","requestedAt","expiresAt"],
    "tenant administration command");
  const commandId=identifier(source.commandId,"commandId"),targetTenantId=identifier(source.targetTenantId,"targetTenantId");
  if(typeof source.action!=="string"||!ACTIONS.has(source.action))fail("Tenant administration action is unsupported.");
  if(typeof source.expectedVersion!=="number"||!Number.isSafeInteger(source.expectedVersion)||source.expectedVersion<0)fail("expectedVersion must be a non-negative safe integer.");
  if(source.action==="provision"&&source.expectedVersion!==0)fail("Provisioning requires expectedVersion zero.");
  if(source.action!=="provision"&&source.expectedVersion<1)fail("Existing-tenant lifecycle commands require a positive expectedVersion.");
  const commandReason=reason(source.reason,"reason");
  if(typeof source.idempotencyKey!=="string"||!IDEMPOTENCY.test(source.idempotencyKey))fail("A valid tenant command idempotency key is required.");
  const requestedAt=timestamp(source.requestedAt,"requestedAt"),expiresAt=timestamp(source.expiresAt,"expiresAt");
  if(expiresAt<=requestedAt||Date.parse(expiresAt)-Date.parse(requestedAt)>MAX_COMMAND_TTL_MS)fail("Tenant command expiry must be within ten minutes of request time.");
  const mfaVerifiedAt=timestamp(actor.mfaVerifiedAt,"mfaVerifiedAt");
  if(mfaVerifiedAt>requestedAt||Date.parse(requestedAt)-Date.parse(mfaVerifiedAt)>MAX_MFA_AGE_MS)fail("Phishing-resistant MFA must be verified within five minutes before the request.");
  const approval=strictRecord(approvalEvidence,
    ["approvalId","targetTenantId","action","expectedVersion","approvedBy","approverGrantId","approverMfaAssurance","approverMfaVerifiedAt","approvedAt","decision","reason"],
    ["approvalId","targetTenantId","action","expectedVersion","approvedBy","approverGrantId","approverMfaAssurance","approverMfaVerifiedAt","approvedAt","decision","reason"],
    "independent approval");
  if(approval.decision!=="approved")fail("Tenant administration requires an approved independent decision.");
  if(approval.targetTenantId!==targetTenantId||approval.action!==source.action||approval.expectedVersion!==source.expectedVersion)fail("Approval scope must match target tenant, action and expected version.");
  const approvalId=identifier(approval.approvalId,"approvalId"),approvedBy=identifier(approval.approvedBy,"approvedBy"),approverGrantId=identifier(approval.approverGrantId,"approverGrantId");
  if(approvedBy===actorId)fail("Tenant administration requires approval from a different privileged operator.");
  if(approval.approverMfaAssurance!=="phishing-resistant")fail("Independent approval requires phishing-resistant MFA.");
  const approvedAt=timestamp(approval.approvedAt,"approvedAt"),approverMfaVerifiedAt=timestamp(approval.approverMfaVerifiedAt,"approverMfaVerifiedAt");
  if(approvedAt<requestedAt||approvedAt>expiresAt)fail("Approval must occur after the request and before command expiry.");
  if(approverMfaVerifiedAt>approvedAt||Date.parse(approvedAt)-Date.parse(approverMfaVerifiedAt)>MAX_MFA_AGE_MS)fail("Approver MFA must be verified within five minutes before approval.");
  const approvalReason=reason(approval.reason,"approval reason");
  return Object.freeze({
    commandId,targetTenantId,action:source.action as TenantAdministrationAction,expectedVersion:source.expectedVersion,
    reason:commandReason,idempotencyKey:source.idempotencyKey,requestedBy:actorId,platformAdminGrantId,sessionId,
    mfaAssurance:"phishing-resistant",mfaVerifiedAt,requestedAt,expiresAt,approvalId,approvedBy,approverGrantId,approverMfaAssurance:"phishing-resistant",approverMfaVerifiedAt,approvedAt,approvalReason,status:"authorized"
  }) as TenantAdministrationCommand;
}
