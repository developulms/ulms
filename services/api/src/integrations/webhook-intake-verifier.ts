import { createHmac, timingSafeEqual } from "node:crypto";
const MAX_BODY_BYTES=300*1024,MAX_SECRET_BYTES=4096,DEFAULT_CLOCK_SKEW_SECONDS=300;
const SIGNATURE_PATTERN=/^sha256=([a-f0-9]{64})$/;
const IDENTIFIER_PATTERN=/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const EVENT_TYPE_PATTERN=/^[a-z][a-z0-9]*(?:[.-][a-z0-9]+)*$/;
export interface WebhookIntakeHeaders {readonly eventId:string|readonly string[]|undefined;readonly eventType:string|readonly string[]|undefined;readonly timestamp:string|readonly string[]|undefined;readonly signature:string|readonly string[]|undefined;}
export interface VerifiedWebhookEvent {readonly _id:string;readonly tenantId:string;readonly eventType:string;readonly schemaVersion:number;readonly aggregateType:string;readonly aggregateId:string;readonly payload:Readonly<Record<string,unknown>>;readonly occurredAt:string;}
export interface VerifyWebhookIntakeInput {readonly rawBody:Buffer;readonly headers:WebhookIntakeHeaders;readonly secret:string;readonly nowEpochSeconds?:number;readonly maxClockSkewSeconds?:number;}
function oneHeader(v:string|readonly string[]|undefined):string{if(typeof v!=="string"||!v||v.length>256)throw new Error("Webhook authentication failed.");return v;}
function isRecord(v:unknown):v is Record<string,unknown>{return typeof v==="object"&&v!==null&&!Array.isArray(v);}
function boundedIdentifier(v:unknown):v is string{return typeof v==="string"&&IDENTIFIER_PATTERN.test(v);}
/** Verifies raw-body HMAC and stable event envelope. Durable idempotency remains the caller's responsibility. */
export function verifyWebhookIntake(input:VerifyWebhookIntakeInput):Readonly<VerifiedWebhookEvent>{
 if(!input||!Buffer.isBuffer(input.rawBody)||input.rawBody.length===0||input.rawBody.length>MAX_BODY_BYTES||typeof input.secret!=="string")throw new Error("Webhook authentication failed.");
 const secret=Buffer.from(input.secret,"utf8");if(secret.length<32||secret.length>MAX_SECRET_BYTES)throw new Error("Webhook authentication failed.");
 const id=oneHeader(input.headers?.eventId),type=oneHeader(input.headers?.eventType),ts=oneHeader(input.headers?.timestamp),sig=oneHeader(input.headers?.signature);
 if(!IDENTIFIER_PATTERN.test(id)||!EVENT_TYPE_PATTERN.test(type)||!/^(0|[1-9][0-9]{0,10})$/.test(ts))throw new Error("Webhook authentication failed.");
 const timestamp=Number(ts),now=input.nowEpochSeconds??Math.floor(Date.now()/1000),skew=input.maxClockSkewSeconds??DEFAULT_CLOCK_SKEW_SECONDS;
 if(!Number.isSafeInteger(timestamp)||!Number.isSafeInteger(now)||!Number.isSafeInteger(skew)||skew<1||skew>900||Math.abs(now-timestamp)>skew)throw new Error("Webhook authentication failed.");
 const match=SIGNATURE_PATTERN.exec(sig);if(!match)throw new Error("Webhook authentication failed.");
 const expected=createHmac("sha256",secret).update(ts,"utf8").update(".","utf8").update(input.rawBody).digest(),supplied=Buffer.from(match[1],"hex");
 if(supplied.length!==expected.length||!timingSafeEqual(expected,supplied))throw new Error("Webhook authentication failed.");
 let parsed:unknown;try{parsed=JSON.parse(input.rawBody.toString("utf8"));}catch{throw new Error("Webhook authentication failed.");}
 if(!isRecord(parsed))throw new Error("Webhook authentication failed.");
 const allowed=["_id","tenantId","eventType","schemaVersion","aggregateType","aggregateId","payload","occurredAt"];
 if(Object.keys(parsed).length!==allowed.length||Object.keys(parsed).some(k=>!allowed.includes(k))||parsed._id!==id||parsed.eventType!==type||
 !boundedIdentifier(parsed._id)||!boundedIdentifier(parsed.tenantId)||!boundedIdentifier(parsed.aggregateType)||!boundedIdentifier(parsed.aggregateId)||
 !Number.isSafeInteger(parsed.schemaVersion)||(parsed.schemaVersion as number)<1||!isRecord(parsed.payload)||typeof parsed.occurredAt!=="string"||!Number.isFinite(Date.parse(parsed.occurredAt)))throw new Error("Webhook authentication failed.");
 return Object.freeze({_id:parsed._id as string,tenantId:parsed.tenantId as string,eventType:parsed.eventType as string,schemaVersion:parsed.schemaVersion as number,aggregateType:parsed.aggregateType as string,aggregateId:parsed.aggregateId as string,payload:Object.freeze({...parsed.payload}),occurredAt:parsed.occurredAt});
}
