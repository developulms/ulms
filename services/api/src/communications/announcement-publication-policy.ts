import { BadRequestException } from "@nestjs/common";
const ID = /^[A-Za-z0-9][A-Za-z0-9._:@/-]{0,127}$/;
export type AnnouncementStatus = "draft" | "pendingApproval" | "scheduled" | "published" | "withdrawn";
export interface Announcement {
 readonly announcementId:string; readonly tenantId:string; readonly createdBy:string;
 readonly audienceId:string; readonly version:number; readonly title:string; readonly body:string;
 readonly locale:string; readonly scheduledAt:string|null; readonly status:AnnouncementStatus;
 readonly approval?:Readonly<{approvalId:string;approvedBy:string;approvedAt:string}>;
 readonly publishedAt?:string; readonly withdrawnAt?:string; readonly withdrawalReason?:string;
}
export interface AnnouncementAction {readonly action:"submit"|"approve"|"publish"|"withdraw";readonly actorId:string;readonly expectedVersion:number;readonly at:string;readonly approvalId?:string;readonly reason?:string;}
function record(x:unknown):x is Record<string,unknown>{return typeof x==="object"&&x!==null&&!Array.isArray(x);}
function id(x:unknown,k:string):string{if(typeof x!=="string"||!ID.test(x)||x.trim()!==x)throw new BadRequestException(k+" is invalid");return x;}
function iso(x:unknown,k:string):string{if(typeof x!=="string"||x.length>40||!Number.isFinite(Date.parse(x))||new Date(x).toISOString()!==x)throw new BadRequestException(k+" must be canonical ISO-8601");return x;}
function text(x:unknown,k:string,max:number):string{if(typeof x!=="string"||x.trim()!==x||x.length<1||x.length>max)throw new BadRequestException(k+" is invalid");return x;}
export function createAnnouncementDraft(x:unknown):Announcement{
 if(!record(x))throw new BadRequestException("Draft must be an object");
 const keys=["announcementId","tenantId","createdBy","audienceId","version","title","body","locale","scheduledAt"];
 if(Object.keys(x).some(k=>!keys.includes(k)))throw new BadRequestException("Unsupported draft fields");
 if(x.version!==1)throw new BadRequestException("Draft version must start at 1");
 let locale:string;try{const ls=Intl.getCanonicalLocales(String(x.locale));if(ls.length!==1)throw Error();locale=ls[0];}catch{throw new BadRequestException("Invalid BCP-47 locale");}
 return Object.freeze({announcementId:id(x.announcementId,"announcementId"),tenantId:id(x.tenantId,"tenantId"),createdBy:id(x.createdBy,"createdBy"),audienceId:id(x.audienceId,"audienceId"),version:1,title:text(x.title,"title",180),body:text(x.body,"body",12000),locale,scheduledAt:x.scheduledAt==null?null:iso(x.scheduledAt,"scheduledAt"),status:"draft"});
}
/** Pure lifecycle decision only; caller enforces tenant scope, RBAC/ABAC, audience ownership and atomic audit/outbox persistence. */
export function transitionAnnouncement(current:Announcement,input:AnnouncementAction):{allowed:boolean;code:string;announcement:Announcement}{
 const deny=(code:string)=>({allowed:false,code,announcement:current});
 if(!record(current)||!record(input))throw new BadRequestException("Invalid transition context");
 id(input.actorId,"actorId");iso(input.at,"at");
 if(!Number.isSafeInteger(input.expectedVersion)||input.expectedVersion<1)throw new BadRequestException("Invalid expected version");
 if(input.expectedVersion!==current.version)return deny("VERSION_CONFLICT");
 if(current.status==="withdrawn")return deny("ALREADY_WITHDRAWN");
 const next=(patch:Partial<Announcement>,code:string)=>({allowed:true,code,announcement:Object.freeze({...current,...patch,version:current.version+1})});
 if(input.action==="submit"){if(current.status!=="draft")return deny("NOT_DRAFT");if(input.actorId!==current.createdBy)return deny("CREATOR_REQUIRED");return next({status:"pendingApproval"},"SUBMITTED");}
 if(input.action==="approve"){if(current.status!=="pendingApproval")return deny("NOT_PENDING_APPROVAL");if(input.actorId===current.createdBy)return deny("INDEPENDENT_APPROVAL_REQUIRED");const approval=Object.freeze({approvalId:id(input.approvalId,"approvalId"),approvedBy:input.actorId,approvedAt:input.at});if(current.scheduledAt&&Date.parse(current.scheduledAt)>Date.parse(input.at))return next({approval,status:"scheduled"},"SCHEDULED");return next({approval,status:"published",publishedAt:input.at},"PUBLISHED");}
 if(input.action==="publish"){if(current.status!=="scheduled"||!current.approval)return deny("NOT_APPROVED_OR_SCHEDULED");if(!current.scheduledAt||Date.parse(input.at)<Date.parse(current.scheduledAt))return deny("NOT_DUE");return next({status:"published",publishedAt:input.at},"PUBLISHED");}
 if(input.action==="withdraw"){const reason=text(input.reason,"withdrawal reason",500);if(reason.length<12)throw new BadRequestException("Withdrawal reason must contain at least 12 characters");return next({status:"withdrawn",withdrawnAt:input.at,withdrawalReason:reason},"WITHDRAWN");}
 throw new BadRequestException("Unsupported announcement action");
}
