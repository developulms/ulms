export type LearningSubmission={_id:string;assignmentId:string;courseOfferingId:string;responseText:string;status:"submitted"|"reviewed"|"returned";attempt:number;feedback:string|null;reviewedAt:string|null;createdAt:string;updatedAt:string};
export type LearningAssignment={_id:string;courseOfferingId:string;title:string;instructions:string;dueAt:string|null;status:"draft"|"published"|"closed";createdAt:string;updatedAt:string;submission?:LearningSubmission|null};
export function isLearningSubmission(value:unknown):value is LearningSubmission;
export function isLearningAssignment(value:unknown):value is LearningAssignment;
export function isLearningAssignmentList(value:unknown):value is {items:LearningAssignment[];limit:number};
export function isLearningSubmissionList(value:unknown):value is {items:LearningSubmission[];limit:number};
