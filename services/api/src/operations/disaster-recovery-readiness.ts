const ID=/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const SECRET_REF=/^evidence:\/\/[A-Za-z0-9][A-Za-z0-9._/-]*$/;
function validDate(value:unknown):value is string{if(typeof value!=="string"||!Number.isFinite(Date.parse(value)))return false;try{return new Date(value).toISOString()===value;}catch{return false;}}
function validScope(value:any):boolean{return !!value&&((value.kind==="tenant"&&typeof value.tenantId==="string"&&ID.test(value.tenantId))||(value.kind==="platform"&&value.tenantId===null));}
function invalid(){return Object.freeze({ready:false as const,reason:"INVALID_RECOVERY_PLAN" as const});}
export interface DisasterRecoveryPlanInput{
 readonly planId:string;readonly version:number;readonly scope:{readonly kind:"tenant"|"platform";readonly tenantId:string|null};
 readonly status:"draft"|"approved"|"retired";readonly ownerId:string;readonly approverId:string;readonly approvedAt:string;
 readonly lastReviewedAt:string;readonly nextReviewAt:string;readonly rtoSeconds:number;readonly rpoSeconds:number;
 readonly escalationContacts:readonly {readonly contactReference:string;readonly role:"incident-commander"|"technical-lead"|"communications"|"executive";}[];
 readonly procedures:readonly {readonly stepId:string;readonly ownerRole:string;readonly action:string;readonly verification:string;readonly maxDurationSeconds:number;}[];
 readonly dependencies:{readonly backupRestoreVerified:boolean;readonly observabilityReady:boolean;readonly incidentRunbookReference:string};
 readonly lastExercise:{readonly exerciseId:string;readonly completedAt:string;readonly outcome:"passed"|"failed";readonly measuredRtoSeconds:number;readonly measuredRpoSeconds:number;readonly evidenceReference:string};
}
/** Validates recovery-plan readiness metadata only; it does not declare a live service recovered. */
export function evaluateDisasterRecoveryReadiness(plan:DisasterRecoveryPlanInput,requestedScope:DisasterRecoveryPlanInput["scope"],now:string){
 if(!plan||!validScope(plan.scope)||!validScope(requestedScope)||!validDate(now)||!ID.test(plan.planId)||!Number.isSafeInteger(plan.version)||plan.version<1||
  !["draft","approved","retired"].includes(plan.status)||!ID.test(plan.ownerId)||!ID.test(plan.approverId)||plan.ownerId===plan.approverId||
  !validDate(plan.approvedAt)||!validDate(plan.lastReviewedAt)||!validDate(plan.nextReviewAt)||
  !Number.isSafeInteger(plan.rtoSeconds)||plan.rtoSeconds<1||plan.rtoSeconds>31536000||
  !Number.isSafeInteger(plan.rpoSeconds)||plan.rpoSeconds<0||plan.rpoSeconds>31536000||
  !Array.isArray(plan.escalationContacts)||plan.escalationContacts.length<2||
  !Array.isArray(plan.procedures)||plan.procedures.length<3||
  !plan.dependencies||typeof plan.dependencies.backupRestoreVerified!=="boolean"||typeof plan.dependencies.observabilityReady!=="boolean"||
  typeof plan.dependencies.incidentRunbookReference!=="string"||!SECRET_REF.test(plan.dependencies.incidentRunbookReference)||
  !plan.lastExercise||!ID.test(plan.lastExercise.exerciseId)||!validDate(plan.lastExercise.completedAt)||
  !["passed","failed"].includes(plan.lastExercise.outcome)||!Number.isSafeInteger(plan.lastExercise.measuredRtoSeconds)||plan.lastExercise.measuredRtoSeconds<0||
  !Number.isSafeInteger(plan.lastExercise.measuredRpoSeconds)||plan.lastExercise.measuredRpoSeconds<0||
  typeof plan.lastExercise.evidenceReference!=="string"||!SECRET_REF.test(plan.lastExercise.evidenceReference))return invalid();
 const contactRoles=new Set(["incident-commander","technical-lead","communications","executive"]);
 const contactRefs=new Set<string>();
 for(const contact of plan.escalationContacts){if(!contact||!ID.test(contact.contactReference)||!contactRoles.has(contact.role)||contactRefs.has(contact.contactReference))return invalid();contactRefs.add(contact.contactReference);}
 const stepIds=new Set<string>();
 for(const step of plan.procedures){if(!step||!ID.test(step.stepId)||stepIds.has(step.stepId)||!ID.test(step.ownerRole)||typeof step.action!=="string"||step.action.trim().length<10||step.action.length>1000||typeof step.verification!=="string"||step.verification.trim().length<5||step.verification.length>500||!Number.isSafeInteger(step.maxDurationSeconds)||step.maxDurationSeconds<1||step.maxDurationSeconds>86400)return invalid();stepIds.add(step.stepId);}
 if(plan.scope.kind!==requestedScope.kind||plan.scope.tenantId!==requestedScope.tenantId)return Object.freeze({ready:false as const,reason:"RECOVERY_SCOPE_MISMATCH" as const});
 if(plan.status!=="approved")return Object.freeze({ready:false as const,reason:"PLAN_NOT_APPROVED" as const});
 const current=Date.parse(now),approved=Date.parse(plan.approvedAt),reviewed=Date.parse(plan.lastReviewedAt),nextReview=Date.parse(plan.nextReviewAt),exercise=Date.parse(plan.lastExercise.completedAt);
 if(approved>current||reviewed>current||approved<reviewed-31536000000||nextReview<=current||nextReview<=reviewed||current-reviewed>31536000000||exercise>current||current-exercise>31536000000)
  return Object.freeze({ready:false as const,reason:"REVIEW_OR_EXERCISE_STALE" as const});
 if(!plan.dependencies.backupRestoreVerified)return Object.freeze({ready:false as const,reason:"BACKUP_RESTORE_NOT_VERIFIED" as const});
 if(!plan.dependencies.observabilityReady)return Object.freeze({ready:false as const,reason:"OBSERVABILITY_NOT_READY" as const});
 if(plan.lastExercise.outcome!=="passed"||plan.lastExercise.measuredRtoSeconds>plan.rtoSeconds||plan.lastExercise.measuredRpoSeconds>plan.rpoSeconds)
  return Object.freeze({ready:false as const,reason:"RECOVERY_EXERCISE_FAILED_OR_TARGET_MISSED" as const});
 return Object.freeze({ready:true as const,reason:"RECOVERY_PLAN_READY" as const,planId:plan.planId,version:plan.version,scope:Object.freeze({...plan.scope}),rtoSeconds:plan.rtoSeconds,rpoSeconds:plan.rpoSeconds,exerciseId:plan.lastExercise.exerciseId,procedureCount:plan.procedures.length,escalationContactCount:contactRefs.size});
}
