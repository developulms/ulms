function record(value){return !!value&&typeof value==="object"&&!Array.isArray(value)&&Object.getPrototypeOf(value)===Object.prototype;}
function date(value){return typeof value==="string"&&Number.isFinite(Date.parse(value));}
function nullableDate(value){return value===null||date(value);}
function onlyKeys(value,keys){return Object.keys(value).every(key=>keys.includes(key));}
export function isLearningSubmission(value){
 return record(value)&&onlyKeys(value,["_id","assignmentId","courseOfferingId","responseText","status","attempt","feedback","reviewedAt","createdAt","updatedAt"])&&typeof value._id==="string"&&typeof value.assignmentId==="string"&&typeof value.courseOfferingId==="string"&&typeof value.responseText==="string"&&["submitted","reviewed","returned"].includes(String(value.status))&&Number.isSafeInteger(value.attempt)&&Number(value.attempt)>0&&(value.feedback===null||typeof value.feedback==="string")&&nullableDate(value.reviewedAt)&&date(value.createdAt)&&date(value.updatedAt);
}
export function isLearningAssignment(value){
 return record(value)&&onlyKeys(value,["_id","courseOfferingId","title","instructions","dueAt","status","createdAt","updatedAt","submission"])&&typeof value._id==="string"&&typeof value.courseOfferingId==="string"&&typeof value.title==="string"&&typeof value.instructions==="string"&&(value.dueAt===null||date(value.dueAt))&&["draft","published","closed"].includes(String(value.status))&&date(value.createdAt)&&date(value.updatedAt)&&(value.submission===undefined||value.submission===null||isLearningSubmission(value.submission));
}
export function isLearningAssignmentList(value){
 return record(value)&&Array.isArray(value.items)&&value.items.length<=200&&value.items.every(isLearningAssignment)&&Number.isSafeInteger(value.limit)&&Number(value.limit)>0&&Number(value.limit)<=200;
}
export function isLearningSubmissionList(value){
 return record(value)&&Array.isArray(value.items)&&value.items.length<=200&&value.items.every(isLearningSubmission)&&Number.isSafeInteger(value.limit)&&Number(value.limit)>0&&Number(value.limit)<=200;
}
