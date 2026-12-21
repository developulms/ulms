const ID=/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const SHA256=/^[a-f0-9]{64}$/;
const SECRET_REF=/^secret:\/\/[A-Za-z0-9][A-Za-z0-9._/-]*$/;
const ENVIRONMENTS=["development","preview","production"] as const;
type Environment=typeof ENVIRONMENTS[number];
function canonicalDate(value:unknown):value is string{if(typeof value!=="string"||!Number.isFinite(Date.parse(value)))return false;try{return new Date(value).toISOString()===value;}catch{return false;}}
function invalid(reason:"INVALID_DEPLOYMENT_PLAN"|"APPROVAL_NOT_INDEPENDENT"|"PROMOTION_ORDER_INVALID"|"PRODUCTION_GUARD_FAILED"){return Object.freeze({allowed:false as const,reason});}
export interface DeploymentEnvironmentPlan{
 readonly planId:string;readonly version:number;readonly environment:Environment;readonly status:"draft"|"approved"|"retired";
 readonly projectId:string;readonly artifactSha256:string;readonly configRevision:number;
 readonly createdBy:string;readonly approvedBy:string;readonly deployedBy:string;readonly approvedAt:string;
 readonly variables:readonly {readonly key:string;readonly kind:"literal"|"secret-reference";readonly value:string}[];
 readonly promotionEvidence?:{readonly sourceEnvironment:Environment;readonly artifactSha256:string;readonly verifiedAt:string};
 readonly rollbackArtifactSha256?:string;readonly demoDataEnabled:boolean;
}
/** Metadata-only release gate. It never deploys artifacts or reads secret values. */
export function evaluateDeploymentEnvironmentPlan(plan:DeploymentEnvironmentPlan,now:string){
 if(!plan||!ID.test(plan.planId)||!Number.isSafeInteger(plan.version)||plan.version<1||
  !ENVIRONMENTS.includes(plan.environment)||!["draft","approved","retired"].includes(plan.status)||
  !ID.test(plan.projectId)||!SHA256.test(plan.artifactSha256)||!Number.isSafeInteger(plan.configRevision)||plan.configRevision<1||
  !ID.test(plan.createdBy)||!ID.test(plan.approvedBy)||!ID.test(plan.deployedBy)||!canonicalDate(plan.approvedAt)||!canonicalDate(now)||
  !Array.isArray(plan.variables)||plan.variables.length>200||typeof plan.demoDataEnabled!=="boolean")return invalid("INVALID_DEPLOYMENT_PLAN");
 const keys=new Set<string>();
 for(const variable of plan.variables){
  if(!variable||typeof variable.key!=="string"||!/^[A-Z][A-Z0-9_]{1,63}$/.test(variable.key)||keys.has(variable.key)||
   !["literal","secret-reference"].includes(variable.kind)||typeof variable.value!=="string"||variable.value.length>2048)return invalid("INVALID_DEPLOYMENT_PLAN");
  keys.add(variable.key);
  const secretLike=/(SECRET|TOKEN|PASSWORD|PRIVATE_KEY|API_KEY|CLIENT_SECRET|CREDENTIAL)/.test(variable.key);
  if(variable.kind==="secret-reference"){if(!SECRET_REF.test(variable.value)||variable.value.includes(".."))return invalid("INVALID_DEPLOYMENT_PLAN");}
  else if(secretLike||variable.value.trim().length===0)return invalid("INVALID_DEPLOYMENT_PLAN");
 }
 if(plan.status!=="approved")return Object.freeze({allowed:false as const,reason:"DEPLOYMENT_NOT_APPROVED" as const});
 if(plan.createdBy===plan.approvedBy||plan.deployedBy===plan.approvedBy)return invalid("APPROVAL_NOT_INDEPENDENT");
 const approved=Date.parse(plan.approvedAt),current=Date.parse(now);
 if(approved>current||current-approved>7*86400000)return invalid("INVALID_DEPLOYMENT_PLAN");
 if(plan.environment==="development"&&plan.promotionEvidence)return invalid("PROMOTION_ORDER_INVALID");
 if(plan.environment==="preview"){
  if(!plan.promotionEvidence||plan.promotionEvidence.sourceEnvironment!=="development"||
   plan.promotionEvidence.artifactSha256!==plan.artifactSha256||!canonicalDate(plan.promotionEvidence.verifiedAt)||
   Date.parse(plan.promotionEvidence.verifiedAt)>current)return invalid("PROMOTION_ORDER_INVALID");
 }
 if(plan.environment==="production"){
  if(!plan.promotionEvidence||plan.promotionEvidence.sourceEnvironment!=="preview"||
   plan.promotionEvidence.artifactSha256!==plan.artifactSha256||!canonicalDate(plan.promotionEvidence.verifiedAt)||
   Date.parse(plan.promotionEvidence.verifiedAt)>current||!SHA256.test(plan.rollbackArtifactSha256||"")||plan.demoDataEnabled)return invalid("PRODUCTION_GUARD_FAILED");
 }
 return Object.freeze({allowed:true as const,reason:"DEPLOYMENT_POLICY_VERIFIED" as const,planId:plan.planId,version:plan.version,
  environment:plan.environment,projectId:plan.projectId,artifactSha256:plan.artifactSha256,configRevision:plan.configRevision,
  variableCount:plan.variables.length,secretReferenceCount:plan.variables.filter(v=>v.kind==="secret-reference").length,
  approvedAt:plan.approvedAt,rollbackAvailable:plan.environment==="production"});
}
