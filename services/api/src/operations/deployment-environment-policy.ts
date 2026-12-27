import { types as utilTypes } from "node:util";

function snapshotRecord(value: unknown, allowed: readonly string[], required: readonly string[] = allowed): Record<string, unknown> | null {
 try {
  if (!value || typeof value !== "object" || Array.isArray(value) || utilTypes.isProxy(value)) return null;
  const prototype=Object.getPrototypeOf(value);
  if (prototype!==Object.prototype && prototype!==null) return null;
  const keys=Reflect.ownKeys(value);
  if (keys.some(key=>typeof key!=="string" || !allowed.includes(key)) || required.some(key=>!keys.includes(key))) return null;
  const result:Record<string,unknown>=Object.create(null);
  for(const key of keys as string[]){const descriptor=Object.getOwnPropertyDescriptor(value,key);if(!descriptor||descriptor.enumerable!==true||!Object.prototype.hasOwnProperty.call(descriptor,"value"))return null;result[key]=descriptor.value;}
  return result;
 } catch { return null; }
}
function snapshotArray(value: unknown, maximum: number): unknown[] | null {
 try {
  if(!Array.isArray(value)||utilTypes.isProxy(value)||Object.getPrototypeOf(value)!==Array.prototype)return null;
  const length=Object.getOwnPropertyDescriptor(value,"length")?.value;
  if(!Number.isSafeInteger(length)||length<0||length>maximum)return null;
  const keys=Reflect.ownKeys(value);
  if(keys.length!==length+1||keys.some(key=>key!=="length"&&(typeof key!=="string"||!/^(0|[1-9]\\d*)$/.test(key)||Number(key)>=length)))return null;
  const result:unknown[]=[];
  for(let i=0;i<length;i++){const descriptor=Object.getOwnPropertyDescriptor(value,String(i));if(!descriptor||descriptor.enumerable!==true||!Object.prototype.hasOwnProperty.call(descriptor,"value"))return null;result.push(descriptor.value);}
  return result;
 } catch { return null; }
}
import { types as utilTypes } from "node:util";

const ID=/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const SHA256=/^[a-f0-9]{64}$/;
const SECRET_REF=/^secret:\/\/[A-Za-z0-9][A-Za-z0-9._/-]*$/;
const ENVIRONMENTS=["development","preview","production"] as const;
type Environment=typeof ENVIRONMENTS[number];
type SafeRecord=Record<string,unknown>;

export interface DeploymentEnvironmentPlan{
 readonly planId:string;readonly version:number;readonly environment:Environment;readonly status:"draft"|"approved"|"retired";
 readonly projectId:string;readonly artifactSha256:string;readonly configRevision:number;
 readonly createdBy:string;readonly approvedBy:string;readonly deployedBy:string;readonly approvedAt:string;
 readonly variables:readonly {readonly key:string;readonly kind:"literal"|"secret-reference";readonly value:string}[];
 readonly promotionEvidence?:{readonly sourceEnvironment:Environment;readonly artifactSha256:string;readonly verifiedAt:string};
 readonly rollbackArtifactSha256?:string;readonly demoDataEnabled:boolean;
}


function snapshotRecord(value:unknown,allowedKeys:readonly string[],requiredKeys:readonly string[]=allowedKeys):SafeRecord|null{
 try{
  if(!value||typeof value!=="object"||Array.isArray(value)||utilTypes.isProxy(value))return null;
  const prototype=Object.getPrototypeOf(value);
  if(prototype!==Object.prototype&&prototype!==null)return null;
  const keys=Reflect.ownKeys(value);
  if(keys.some(key=>typeof key!=="string"||!allowedKeys.includes(key))||requiredKeys.some(key=>!keys.includes(key)))return null;
  const result:SafeRecord=Object.create(null) as SafeRecord;
  for(const key of keys as string[]){
   const descriptor=Object.getOwnPropertyDescriptor(value,key);
   if(!descriptor||descriptor.enumerable!==true||!Object.prototype.hasOwnProperty.call(descriptor,"value"))return null;
   result[key]=descriptor.value;
  }
  return result;
 }catch{return null;}
}
function snapshotArray(value:unknown,maximum:number):unknown[]|null{
 try{
  if(!Array.isArray(value)||utilTypes.isProxy(value)||Object.getPrototypeOf(value)!==Array.prototype)return null;
  const length=Object.getOwnPropertyDescriptor(value,"length")?.value;
  if(!Number.isSafeInteger(length)||length<0||length>maximum)return null;
  const keys=Reflect.ownKeys(value);
  if(keys.length!==length+1||keys.some(key=>key!=="length"&&(typeof key!=="string"||!/^(0|[1-9]\d*)$/.test(key)||Number(key)>=length)))return null;
  const result:unknown[]=[];
  for(let i=0;i<length;i++){
   const descriptor=Object.getOwnPropertyDescriptor(value,String(i));
   if(!descriptor||descriptor.enumerable!==true||!Object.prototype.hasOwnProperty.call(descriptor,"value"))return null;
   result.push(descriptor.value);
  }
  return result;
 }catch{return null;}
}
function canonicalDate(value:unknown):value is string{
 if(typeof value!=="string"||!Number.isFinite(Date.parse(value)))return false;
 try{return new Date(value).toISOString()===value;}catch{return false;}
}
function invalid(reason:"INVALID_DEPLOYMENT_PLAN"|"APPROVAL_NOT_INDEPENDENT"|"PROMOTION_ORDER_INVALID"|"PRODUCTION_GUARD_FAILED"){
 return Object.freeze({allowed:false as const,reason});
}
/** Metadata-only release gate. It never deploys artifacts or reads secret values. */
export function evaluateDeploymentEnvironmentPlan(plan:DeploymentEnvironmentPlan,now:string){
 const raw=snapshotRecord(plan,["planId","version","environment","status","projectId","artifactSha256","configRevision","createdBy","approvedBy","deployedBy","approvedAt","variables","promotionEvidence","rollbackArtifactSha256","demoDataEnabled"],["planId","version","environment","status","projectId","artifactSha256","configRevision","createdBy","approvedBy","deployedBy","approvedAt","variables","demoDataEnabled"]);
 if(!raw)return invalid("INVALID_DEPLOYMENT_PLAN");
 const rawVariables=snapshotArray(raw.variables,200);
 if(!rawVariables)return invalid("INVALID_DEPLOYMENT_PLAN");
 const variables:DeploymentEnvironmentPlan["variables"][number][]=[];
 for(const item of rawVariables){const variable=snapshotRecord(item,["key","kind","value"]);if(!variable)return invalid("INVALID_DEPLOYMENT_PLAN");variables.push(variable as unknown as DeploymentEnvironmentPlan["variables"][number]);}
 let promotionEvidence:DeploymentEnvironmentPlan["promotionEvidence"];
 if(raw.promotionEvidence!==undefined){const evidence=snapshotRecord(raw.promotionEvidence,["sourceEnvironment","artifactSha256","verifiedAt"]);if(!evidence)return invalid("INVALID_DEPLOYMENT_PLAN");promotionEvidence=evidence as unknown as DeploymentEnvironmentPlan["promotionEvidence"];} 
 plan=Object.assign(Object.create(null),raw,{variables,...(promotionEvidence?{promotionEvidence}: {})}) as DeploymentEnvironmentPlan;
 const source=snapshotRecord(plan,[
  "planId","version","environment","status","projectId","artifactSha256","configRevision",
  "createdBy","approvedBy","deployedBy","approvedAt","variables","promotionEvidence",
  "rollbackArtifactSha256","demoDataEnabled"
 ],["planId","version","environment","status","projectId","artifactSha256","configRevision",
  "createdBy","approvedBy","deployedBy","approvedAt","variables","demoDataEnabled"]);
 if(!source)return invalid("INVALID_DEPLOYMENT_PLAN");
 const variables=snapshotArray(source.variables,200);
 if(!variables||typeof source.planId!=="string"||!ID.test(source.planId)||!Number.isSafeInteger(source.version)||(source.version as number)<1||
  typeof source.environment!=="string"||!ENVIRONMENTS.includes(source.environment as Environment)||
  typeof source.status!=="string"||!["draft","approved","retired"].includes(source.status)||
  typeof source.projectId!=="string"||!ID.test(source.projectId)||typeof source.artifactSha256!=="string"||!SHA256.test(source.artifactSha256)||
  !Number.isSafeInteger(source.configRevision)||(source.configRevision as number)<1||
  typeof source.createdBy!=="string"||!ID.test(source.createdBy)||
  typeof source.approvedBy!=="string"||!ID.test(source.approvedBy)||
  typeof source.deployedBy!=="string"||!ID.test(source.deployedBy)||
  !canonicalDate(source.approvedAt)||!canonicalDate(now)||typeof source.demoDataEnabled!=="boolean")return invalid("INVALID_DEPLOYMENT_PLAN");
 const keys=new Set<string>();
 let secretReferenceCount=0;
 for(const raw of variables){
  const variable=snapshotRecord(raw,["key","kind","value"]);
  if(!variable||typeof variable.key!=="string"||!/^[A-Z][A-Z0-9_]{1,63}$/.test(variable.key)||keys.has(variable.key)||
   typeof variable.kind!=="string"||!["literal","secret-reference"].includes(variable.kind)||
   typeof variable.value!=="string"||variable.value.length>2048)return invalid("INVALID_DEPLOYMENT_PLAN");
  keys.add(variable.key);
  const secretLike=/(SECRET|TOKEN|PASSWORD|PRIVATE_KEY|API_KEY|CLIENT_SECRET|CREDENTIAL)/.test(variable.key);
  if(variable.kind==="secret-reference"){
   if(!SECRET_REF.test(variable.value)||variable.value.includes(".."))return invalid("INVALID_DEPLOYMENT_PLAN");
   secretReferenceCount++;
  }else if(secretLike||variable.value.trim().length===0)return invalid("INVALID_DEPLOYMENT_PLAN");
 }
 if(source.status!=="approved")return Object.freeze({allowed:false as const,reason:"DEPLOYMENT_NOT_APPROVED" as const});
 if(source.createdBy===source.approvedBy||source.deployedBy===source.approvedBy)return invalid("APPROVAL_NOT_INDEPENDENT");
 const approved=Date.parse(source.approvedAt),current=Date.parse(now);
 if(approved>current||current-approved>7*86400000)return invalid("INVALID_DEPLOYMENT_PLAN");
 const environment=source.environment as Environment;
 const evidence=source.promotionEvidence===undefined?null:snapshotRecord(source.promotionEvidence,
  ["sourceEnvironment","artifactSha256","verifiedAt"]);
 if(source.promotionEvidence!==undefined&&!evidence)return invalid("INVALID_DEPLOYMENT_PLAN");
 if(environment==="development"&&evidence)return invalid("PROMOTION_ORDER_INVALID");
 if(environment==="preview"){
  if(!evidence||evidence.sourceEnvironment!=="development"||evidence.artifactSha256!==source.artifactSha256||
   !canonicalDate(evidence.verifiedAt)||Date.parse(evidence.verifiedAt)>current)return invalid("PROMOTION_ORDER_INVALID");
 }
 if(environment==="production"){
  if(!evidence||evidence.sourceEnvironment!=="preview"||evidence.artifactSha256!==source.artifactSha256||
   !canonicalDate(evidence.verifiedAt)||Date.parse(evidence.verifiedAt)>current||
   typeof source.rollbackArtifactSha256!=="string"||!SHA256.test(source.rollbackArtifactSha256)||source.demoDataEnabled)
   return invalid("PRODUCTION_GUARD_FAILED");
 }
 return Object.freeze({allowed:true as const,reason:"DEPLOYMENT_POLICY_VERIFIED" as const,
  planId:source.planId as string,version:source.version as number,environment,projectId:source.projectId as string,
  artifactSha256:source.artifactSha256 as string,configRevision:source.configRevision as number,
  variableCount:variables.length,secretReferenceCount,approvedAt:source.approvedAt as string,
  rollbackAvailable:environment==="production"});
}
