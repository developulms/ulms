export type UserLifecycleStatus = "invited" | "active" | "suspended" | "deactivated";
export type UserLifecycleAction = "accept-invitation" | "suspend" | "reactivate" | "deactivate";
export interface UserLifecycleTransition {
 readonly action: "invite" | UserLifecycleAction;
 readonly actorId: string;
 readonly reason?: string;
 readonly at: string;
}
export interface UserLifecycleState {
 readonly tenantId: string;
 readonly subjectId: string;
 readonly status: UserLifecycleStatus;
 readonly version: number;
 readonly createdAt: string;
 readonly updatedAt: string;
 readonly invitationExpiresAt?: string;
 readonly lastTransition: UserLifecycleTransition;
}
const ID=/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const MAX_INVITATION_TTL_MS=7*24*60*60*1000;
function fail(): never { throw new Error("User lifecycle transition is invalid."); }
function validId(value: unknown): value is string { return typeof value==="string"&&ID.test(value); }
function validDate(value: Date): boolean { return value instanceof Date&&Number.isFinite(value.getTime()); }
function validateReason(reason: string|undefined, required: boolean): void {
 if (!required && reason===undefined) return;
 if (typeof reason!=="string"||reason.trim().length<10||reason.trim().length>500) fail();
}
export interface CreateUserInvitationInput {
 readonly tenantId:string; readonly subjectId:string; readonly invitedBy:string;
 readonly invitationExpiresAt:Date; readonly now?:Date;
}
/** Creates an invited lifecycle record. Token issuance/delivery and identity linking are external controls. */
export function createInvitedUserLifecycleState(input:CreateUserInvitationInput):Readonly<UserLifecycleState>{
 const now=input.now??new Date();
 if(!validId(input.tenantId)||!validId(input.subjectId)||!validId(input.invitedBy)||!validDate(now)||!validDate(input.invitationExpiresAt))fail();
 const ttl=input.invitationExpiresAt.getTime()-now.getTime();
 if(ttl<=0||ttl>MAX_INVITATION_TTL_MS)fail();
 const at=now.toISOString();
 return Object.freeze({tenantId:input.tenantId,subjectId:input.subjectId,status:"invited",version:1,createdAt:at,updatedAt:at,
  invitationExpiresAt:input.invitationExpiresAt.toISOString(),lastTransition:Object.freeze({action:"invite",actorId:input.invitedBy,at})});
}
export interface TransitionUserLifecycleInput {
 readonly current:Readonly<UserLifecycleState>; readonly action:UserLifecycleAction;
 readonly actorId:string; readonly expectedVersion:number; readonly reason?:string; readonly now?:Date;
}
/**
 * Deterministic state transition policy. Callers must authorize the actor,
 * verify invitation proof, enforce tenant context and persist state + audit
 * event in one MongoDB transaction.
 */
export function transitionUserLifecycle(input:TransitionUserLifecycleInput):Readonly<UserLifecycleState>{
 if(!input||typeof input!=="object")fail();
 const {current,action,actorId,expectedVersion}=input;
 const now=input.now??new Date();
 if(!current||!["invited","active","suspended","deactivated"].includes(current.status)||
  !validDate(new Date(current.createdAt))||!validDate(new Date(current.updatedAt))||
  !current.lastTransition||!validId(current.lastTransition.actorId)||
  !validDate(new Date(current.lastTransition.at))||
  !validId(current.tenantId)||!validId(current.subjectId)||!validId(actorId)||
  !Number.isSafeInteger(current.version)||current.version<1||!Number.isSafeInteger(expectedVersion)||
  expectedVersion!==current.version||!validDate(now))fail();
 let next:UserLifecycleStatus,reasonRequired=true;
 switch(action){
  case "accept-invitation":
   if(current.status!=="invited"||actorId!==current.subjectId||!current.invitationExpiresAt||
    !Number.isFinite(Date.parse(current.invitationExpiresAt))||Date.parse(current.invitationExpiresAt)<=now.getTime())fail();
   next="active";reasonRequired=false;break;
  case "suspend":
   if(current.status!=="active")fail();next="suspended";break;
  case "reactivate":
   if(current.status!=="suspended")fail();next="active";break;
  case "deactivate":
   if(current.status==="deactivated")fail();next="deactivated";break;
  default: fail();
 }
 validateReason(input.reason,reasonRequired);
 const transition=Object.freeze({action,actorId,...(input.reason?{reason:input.reason.trim()}:{}),at:now.toISOString()});
 return Object.freeze({...current,status:next,version:current.version+1,updatedAt:now.toISOString(),lastTransition:transition});
}
