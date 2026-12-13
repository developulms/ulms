export type LearningSubmission={_id:string;assignmentId:string;courseOfferingId:string;responseText:string;status:"submitted"|"reviewed"|"returned";attempt:number;feedback:string|null;reviewedAt:string|null;createdAt:string;updatedAt:string};
export type LearningAssignment={_id:string;courseOfferingId:string;title:string;instructions:string;dueAt:string|null;status:"draft"|"published"|"closed";createdAt:string;updatedAt:string;submission?:LearningSubmission|null};
function record(value:unknown):value is Record<string,unknown>{return !!value&&typeof value==="object"&&!Array.isArray(value)&&Object.getPrototypeOf(value)===Object.prototype;}
function date(value:unknown):value is string{return typeof value==="string"&&Number.isFinite(Date.parse(value));}
function nullableDate(value:unknown):boolean{return value===null||date(value);}
export function isLearningSubmission(value:unknown):value is LearningSubmission{
 return record(value)&&typeof value._id==="string"&&typeof value.assignmentId==="string"&&typeof value.courseOfferingId==="string"&&typeof value.responseText==="string"&&["submitted","reviewed","returned"].includes(String(value.status))&&Number.isSafeInteger(value.attempt)&&Number(value.attempt)>0&&(value.feedback===null||typeof value.feedback==="string")&&nullableDate(value.reviewedAt)&&date(value.createdAt)&&date(value.updatedAt);
}
export function isLearningAssignment(value:unknown):value is LearningAssignment{
 return record(value)&&typeof value._id==="string"&&typeof value.courseOfferingId==="string"&&typeof value.title==="string"&&typeof value.instructions==="string"&&(value.dueAt===null||date(value.dueAt))&&["draft","published","closed"].includes(String(value.status))&&date(value.createdAt)&&date(value.updatedAt)&&(value.submission===undefined||value.submission===null||isLearningSubmission(value.submission));
}
export function isLearningAssignmentList(value:unknown):value is {items:LearningAssignment[];limit:number}{
 return record(value)&&Array.isArray(value.items)&&value.items.length<=200&&value.items.every(isLearningAssignment)&&Number.isSafeInteger(value.limit)&&Number(value.limit)>0&&Number(value.limit)<=200;
}
export function isLearningSubmissionList(value:unknown):value is {items:LearningSubmission[];limit:number}{
 return record(value)&&Array.isArray(value.items)&&value.items.length<=200&&value.items.every(isLearningSubmission)&&Number.isSafeInteger(value.limit)&&Number(value.limit)>0&&Number(value.limit)<=200;
}
