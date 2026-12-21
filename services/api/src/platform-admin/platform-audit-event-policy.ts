import { createHash, timingSafeEqual } from "node:crypto";
const ID=/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const ACTION=/^[a-z][a-z0-9]*(?:[._-][a-z0-9]+)*$/;
const SENSITIVE=/(password|secret|token|authorization|cookie|credential|private.?key|access.?key|refresh.?token|payment.?credential|card.?number)/i;
const ACTOR_TYPES=new Set(["user","platform-admin","system-worker","integration"]);
const OUTCOMES=new Set(["SUCCESS","DENIED","FAILURE","PENDING"]);
const ALLOWED_KEYS=new Set(["eventId","occurredAt","actorType","actorId","tenantId","action","outcome","resourceType","resourceId","correlationId","requestId","reasonCode","metadata"]);
function fail():never{throw new Error("Audit event envelope is invalid.");}
function isPlainRecord(value:unknown):value is Record<string,unknown>{if(!value||typeof value!=="object"||Array.isArray(value))return false;const p=Object.getPrototypeOf(value);return p===Object.prototype||p===null;}
function validId(value:unknown):value is string{return typeof value==="string"&&ID.test(value);}
function validReasonCode(value:unknown):value is string{return typeof value==="string"&&/^[A-Z][A-Z0-9._:-]{0,127}$/.test(value);}
function canonicalDate(value:unknown):value is string{if(typeof value!=="string"||!Number.isFinite(Date.parse(value)))return false;try{return new Date(value).toISOString()===value;}catch{return false;}}
function stableJson(value:unknown):string{
 if(value===null)return "null";
 if(typeof value==="string"||typeof value==="boolean")return JSON.stringify(value);
 if(typeof value==="number"){if(!Number.isFinite(value))fail();return JSON.stringify(value);}
 if(Array.isArray(value))return "["+value.map(stableJson).join(",")+"]";
 if(isPlainRecord(value)){const keys=Object.keys(value).sort();return "{"+keys.map(k=>JSON.stringify(k)+":"+stableJson(value[k])).join(",")+"}";}
 return fail();
}
export interface AuditEventEnvelope {
 readonly _id:string;readonly schemaVersion:1;readonly eventId:string;readonly occurredAt:string;
 readonly actorType:"user"|"platform-admin"|"system-worker"|"integration";readonly actorId:string;
 readonly tenantId:string|null;readonly action:string;readonly outcome:"SUCCESS"|"DENIED"|"FAILURE"|"PENDING";
 readonly resourceType:string;readonly resourceId:string;readonly correlationId:string;
 readonly requestId?:string;readonly reasonCode?:string;readonly metadata?:Readonly<Record<string,string|number|boolean>>;
 readonly integrityHash:string;
}
export interface CreateAuditEventInput {
 readonly eventId:string;readonly occurredAt:string;readonly actorType:"user"|"platform-admin"|"system-worker"|"integration";
 readonly actorId:string;readonly tenantId:string|null;readonly action:string;readonly outcome:"SUCCESS"|"DENIED"|"FAILURE"|"PENDING";
 readonly resourceType:string;readonly resourceId:string;readonly correlationId:string;readonly requestId?:string;
 readonly reasonCode?:string;readonly metadata?:Readonly<Record<string,string|number|boolean>>;
}
function digest(value:Record<string,unknown>):string{return createHash("sha256").update(stableJson(value),"utf8").digest("hex");}
/** Builds a metadata-only audit event. Actor and tenant must come from trusted server context. */
export function createAuditEventEnvelope(input:CreateAuditEventInput,now:Date=new Date()):Readonly<AuditEventEnvelope>{
 if(!isPlainRecord(input)||Reflect.ownKeys(input).some(k=>typeof k!=="string"||!ALLOWED_KEYS.has(k)||!Object.getOwnPropertyDescriptor(input,k)?.enumerable||!Object.prototype.hasOwnProperty.call(Object.getOwnPropertyDescriptor(input,k)??{},"value"))||
  !validId(input.eventId)||!canonicalDate(input.occurredAt)||!ACTOR_TYPES.has(input.actorType)||
  !validId(input.actorId)||!(input.tenantId===null||validId(input.tenantId))||
  typeof input.action!=="string"||input.action.length>128||!ACTION.test(input.action)||
  !OUTCOMES.has(input.outcome)||!validId(input.resourceType)||!validId(input.resourceId)||
  !validId(input.correlationId)||!(input.requestId===undefined||validId(input.requestId))||
  !(input.reasonCode===undefined||validReasonCode(input.reasonCode))||
  !(now instanceof Date)||!Number.isFinite(now.getTime())||Date.parse(input.occurredAt)>now.getTime()+300000)fail();
 let metadata:Record<string,string|number|boolean>|undefined;
 if(input.metadata!==undefined){
  if(!isPlainRecord(input.metadata)||Reflect.ownKeys(input.metadata).length>16||Reflect.ownKeys(input.metadata).some(k=>typeof k!=="string"||!Object.getOwnPropertyDescriptor(input.metadata as object,k)?.enumerable||!Object.prototype.hasOwnProperty.call(Object.getOwnPropertyDescriptor(input.metadata as object,k)??{},"value")))fail();
  metadata={};
  for(const [key,value] of Object.entries(input.metadata)){
   if(!/^[a-z][a-zA-Z0-9]{0,63}$/.test(key)||SENSITIVE.test(key)||
    !(typeof value==="string"&&value.length<=256||typeof value==="number"&&Number.isFinite(value)||typeof value==="boolean"))fail();
   metadata[key]=value;
  }
  if(Buffer.byteLength(stableJson(metadata),"utf8")>2048)fail();
 }
 const base={_id:input.eventId,schemaVersion:1 as const,eventId:input.eventId,occurredAt:input.occurredAt,
  actorType:input.actorType,actorId:input.actorId,tenantId:input.tenantId,action:input.action,outcome:input.outcome,
  resourceType:input.resourceType,resourceId:input.resourceId,correlationId:input.correlationId,
  ...(input.requestId?{requestId:input.requestId}:{}),...(input.reasonCode?{reasonCode:input.reasonCode}:{}),
  ...(metadata?{metadata:Object.freeze({...metadata})}:{})};
 return Object.freeze({...base,integrityHash:digest(base)});
}
/** Detects accidental or unauthorized mutation of the allowlisted event envelope. */
export function verifyAuditEventIntegrity(event:unknown):boolean{
 if(!isPlainRecord(event)||typeof event.integrityHash!=="string"||!/^[a-f0-9]{64}$/.test(event.integrityHash))return false;
 const {integrityHash,...base}=event;
 try{const expected=Buffer.from(digest(base),"hex"),actual=Buffer.from(integrityHash,"hex");return expected.length===actual.length&&timingSafeEqual(expected,actual);}catch{return false;}
}
