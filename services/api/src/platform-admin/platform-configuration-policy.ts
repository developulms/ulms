const ID=/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const KEY=/^[A-Z][A-Z0-9_]{1,127}$/;
const SECRET_REF=/^secret:\/\/[A-Za-z0-9][A-Za-z0-9._/-]*$/;
const SENSITIVE=/(SECRET|TOKEN|PASSWORD|PRIVATE.?KEY|API.?KEY|CREDENTIAL|SIGNING.?KEY)/i;
const ENVIRONMENTS=new Set(["development","preview","production"]);
function fail():never{throw new Error("Platform configuration revision is invalid.");}
function canonicalDate(v:unknown):v is string{if(typeof v!=="string"||!Number.isFinite(Date.parse(v)))return false;try{return new Date(v).toISOString()===v;}catch{return false;}}
function validScope(v:any):boolean{return !!v&&((v.kind==="platform"&&v.tenantId===null)||(v.kind==="tenant"&&typeof v.tenantId==="string"&&ID.test(v.tenantId)));}
export type PlatformConfigValue =
 | Readonly<{key:string;kind:"public";value:string|number|boolean}>
 | Readonly<{key:string;kind:"secret-reference";secretReference:string}>;
export interface PlatformConfigRevisionInput{
 readonly configSetId:string;readonly revisionId:string;readonly revision:number;
 readonly scope:{readonly kind:"platform"|"tenant";readonly tenantId:string|null};
 readonly environment:"development"|"preview"|"production";readonly vercelTeamRef:string;readonly vercelProjectRef:string;
 readonly actorId:string;readonly approverId?:string;readonly approvedAt?:string;
 readonly changedAt:string;readonly reason:string;readonly values:readonly PlatformConfigValue[];
}
export function createPlatformConfigRevision(input:PlatformConfigRevisionInput,now:Date=new Date()){
 if(!input||!ID.test(input.configSetId)||!ID.test(input.revisionId)||!Number.isSafeInteger(input.revision)||input.revision<1||
  !validScope(input.scope)||!ENVIRONMENTS.has(input.environment)||!ID.test(input.vercelTeamRef)||!ID.test(input.vercelProjectRef)||
  !ID.test(input.actorId)||!(input.approverId===undefined||ID.test(input.approverId))||
  !(input.approvedAt===undefined||canonicalDate(input.approvedAt))||!canonicalDate(input.changedAt)||
  !(now instanceof Date)||!Number.isFinite(now.getTime())||Date.parse(input.changedAt)>now.getTime()+300000||
  typeof input.reason!=="string"||input.reason.trim().length<10||input.reason.trim().length>500||
  !Array.isArray(input.values)||input.values.length<1||input.values.length>100)fail();
 if(input.environment==="production"&&(!input.approverId||input.approverId===input.actorId||!input.approvedAt||Date.parse(input.approvedAt)>now.getTime()||Date.parse(input.approvedAt)<Date.parse(input.changedAt)))fail();
 const keys=new Set<string>();
 const values=input.values.map((entry)=>{
  if(!entry||!KEY.test(entry.key)||keys.has(entry.key))fail();
  keys.add(entry.key);
  if(entry.kind==="public"){
   if(SENSITIVE.test(entry.key)||!("value" in entry)||!(typeof entry.value==="string"&&entry.value.length<=2048||typeof entry.value==="number"&&Number.isFinite(entry.value)||typeof entry.value==="boolean"))fail();
   return Object.freeze({key:entry.key,kind:"public" as const,value:entry.value});
  }
  if(entry.kind==="secret-reference"&&SECRET_REF.test(entry.secretReference)&&!entry.secretReference.includes("..")&&!("value" in entry))
   return Object.freeze({key:entry.key,kind:"secret-reference" as const,secretReference:entry.secretReference});
  return fail();
 });
 return Object.freeze({...input,scope:Object.freeze({...input.scope}),values:Object.freeze(values)});
}
/** Returns a safe deployment intent. Secret material is never accepted or emitted. */
export function evaluatePlatformConfigPublication(input:PlatformConfigRevisionInput,now:Date=new Date()){
 if(input?.environment==="production"&&(!input.approverId||input.approverId===input.actorId||!input.approvedAt))return Object.freeze({allowed:false as const,reason:"APPROVAL_REQUIRED" as const});
 let revision;
 try{revision=createPlatformConfigRevision(input,now);}catch{return Object.freeze({allowed:false as const,reason:"INVALID_REVISION" as const});}
 if(revision.environment==="production"&&(!revision.approverId||revision.approverId===revision.actorId||!revision.approvedAt))
  return Object.freeze({allowed:false as const,reason:"APPROVAL_REQUIRED" as const});
 return Object.freeze({allowed:true as const,reason:"CONFIGURATION_POLICY_VALIDATED" as const,
  syncIntent:Object.freeze({configSetId:revision.configSetId,revisionId:revision.revisionId,revision:revision.revision,
   scope:Object.freeze({...revision.scope}),environment:revision.environment,vercelTeamRef:revision.vercelTeamRef,vercelProjectRef:revision.vercelProjectRef,
   actorId:revision.actorId,approverId:revision.approverId??null,changedAt:revision.changedAt,approvedAt:revision.approvedAt??null,
   keys:Object.freeze(revision.values.map(v=>v.key)),containsSecretReferences:revision.values.some(v=>v.kind==="secret-reference"),
   values:revision.values})});
}
