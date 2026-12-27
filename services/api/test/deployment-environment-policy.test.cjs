const test=require("node:test"),assert=require("node:assert/strict");
const {evaluateDeploymentEnvironmentPlan}=require("../dist/operations/deployment-environment-policy");
const now="2026-12-22T12:00:00.000Z";
const hash="a".repeat(64),rollback="b".repeat(64);
const base={planId:"deploy-1",version:1,environment:"development",status:"approved",projectId:"ulms-web",artifactSha256:hash,configRevision:3,createdBy:"author-1",approvedBy:"approver-2",deployedBy:"operator-3",approvedAt:"2026-12-22T10:00:00.000Z",variables:[{key:"PUBLIC_API_URL",kind:"literal",value:"https://api.example.edu"},{key:"PAYMENT_API_KEY",kind:"secret-reference",value:"secret://payments/api-key"}],demoDataEnabled:false};
test("accepts an independently approved development deployment plan",()=>{const r=evaluateDeploymentEnvironmentPlan(base,now);assert.equal(r.allowed,true);assert.equal(r.secretReferenceCount,1);assert.equal(r.rollbackAvailable,false);});
test("rejects malformed artifact, duplicate variables and secret values in plaintext",()=>{assert.equal(evaluateDeploymentEnvironmentPlan({...base,artifactSha256:"bad"},now).reason,"INVALID_DEPLOYMENT_PLAN");assert.equal(evaluateDeploymentEnvironmentPlan({...base,variables:[...base.variables,base.variables[0]]},now).reason,"INVALID_DEPLOYMENT_PLAN");assert.equal(evaluateDeploymentEnvironmentPlan({...base,variables:[{key:"PAYMENT_API_KEY",kind:"literal",value:"plain-secret"}]},now).reason,"INVALID_DEPLOYMENT_PLAN");});
test("requires independent approval and a recent approval record",()=>{assert.equal(evaluateDeploymentEnvironmentPlan({...base,approvedBy:base.createdBy},now).reason,"APPROVAL_NOT_INDEPENDENT");assert.equal(evaluateDeploymentEnvironmentPlan({...base,approvedBy:base.deployedBy},now).reason,"APPROVAL_NOT_INDEPENDENT");assert.equal(evaluateDeploymentEnvironmentPlan({...base,approvedAt:"2026-12-01T10:00:00.000Z"},now).reason,"INVALID_DEPLOYMENT_PLAN");});
test("requires same-artifact development evidence before preview",()=>{const plan={...base,environment:"preview",promotionEvidence:{sourceEnvironment:"development",artifactSha256:hash,verifiedAt:"2026-12-22T11:00:00.000Z"}};assert.equal(evaluateDeploymentEnvironmentPlan(plan,now).allowed,true);assert.equal(evaluateDeploymentEnvironmentPlan({...plan,promotionEvidence:{...plan.promotionEvidence,artifactSha256:rollback}},now).reason,"PROMOTION_ORDER_INVALID");assert.equal(evaluateDeploymentEnvironmentPlan({...plan,promotionEvidence:{...plan.promotionEvidence,sourceEnvironment:"production"}},now).reason,"PROMOTION_ORDER_INVALID");});
test("production requires verified preview, rollback artifact and demo data disabled",()=>{const plan={...base,environment:"production",promotionEvidence:{sourceEnvironment:"preview",artifactSha256:hash,verifiedAt:"2026-12-22T11:00:00.000Z"},rollbackArtifactSha256:rollback};assert.equal(evaluateDeploymentEnvironmentPlan(plan,now).allowed,true);assert.equal(evaluateDeploymentEnvironmentPlan({...plan,demoDataEnabled:true},now).reason,"PRODUCTION_GUARD_FAILED");assert.equal(evaluateDeploymentEnvironmentPlan({...plan,rollbackArtifactSha256:"bad"},now).reason,"PRODUCTION_GUARD_FAILED");});
test("requires an approved plan and rejects development promotion evidence",()=>{assert.equal(evaluateDeploymentEnvironmentPlan({...base,status:"draft"},now).reason,"DEPLOYMENT_NOT_APPROVED");assert.equal(evaluateDeploymentEnvironmentPlan({...base,promotionEvidence:{sourceEnvironment:"development",artifactSha256:hash,verifiedAt:now}},now).reason,"PROMOTION_ORDER_INVALID");});


test("rejects proxy-backed deployment plans and nested variable records before traps execute",()=>{
 let invoked=false;
 const hostilePlan=new Proxy(base,{
  getPrototypeOf(){invoked=true;throw new Error("plan prototype trap");},
  ownKeys(){invoked=true;throw new Error("plan keys trap");}
 });
 assert.equal(evaluateDeploymentEnvironmentPlan(hostilePlan,now).reason,"INVALID_DEPLOYMENT_PLAN");
 const hostileVariable=new Proxy(base.variables[0],{
  get(){invoked=true;throw new Error("variable getter trap");},
  ownKeys(){invoked=true;throw new Error("variable keys trap");}
 });
 assert.equal(evaluateDeploymentEnvironmentPlan({...base,variables:[hostileVariable]},now).reason,"INVALID_DEPLOYMENT_PLAN");
 const hostileEvidence=new Proxy({
  sourceEnvironment:"development",artifactSha256:hash,verifiedAt:"2026-12-22T11:00:00.000Z"
 },{ownKeys(){invoked=true;throw new Error("promotion evidence trap");}});
 assert.equal(evaluateDeploymentEnvironmentPlan({
  ...base,environment:"preview",promotionEvidence:hostileEvidence
 },now).reason,"INVALID_DEPLOYMENT_PLAN");
 assert.equal(invoked,false);
});

test("rejects accessor-backed deployment plans and variable fields without invoking getters",()=>{
 let invoked=false;
 const accessorPlan={...base};
 Object.defineProperty(accessorPlan,"projectId",{
  enumerable:true,get(){invoked=true;throw new Error("project getter");}
 });
 assert.equal(evaluateDeploymentEnvironmentPlan(accessorPlan,now).reason,"INVALID_DEPLOYMENT_PLAN");
 const accessorVariable={...base.variables[0]};
 Object.defineProperty(accessorVariable,"value",{
  enumerable:true,get(){invoked=true;throw new Error("variable value getter");}
 });
 assert.equal(evaluateDeploymentEnvironmentPlan({...base,variables:[accessorVariable]},now).reason,"INVALID_DEPLOYMENT_PLAN");
 assert.equal(invoked,false);
});

test("rejects sparse, decorated, symbol-keyed and oversized variable arrays",()=>{
 const sparse=[];sparse.length=1;
 const decorated=[base.variables[0]];
 Object.defineProperty(decorated,"extra",{value:true,enumerable:false});
 const symbolized=[base.variables[0]];
 symbolized[Symbol("extra")]=true;
 const oversized=Array.from({length:201},()=>base.variables[0]);
 for(const variables of [sparse,decorated,symbolized,oversized]){
  assert.equal(evaluateDeploymentEnvironmentPlan({...base,variables},now).reason,"INVALID_DEPLOYMENT_PLAN");
 }
});

test("rejects non-plain promotion evidence and hidden or symbol plan properties",()=>{
 const evidence=Object.create({inherited:true});
 Object.assign(evidence,{sourceEnvironment:"development",artifactSha256:hash,verifiedAt:"2026-12-22T11:00:00.000Z"});
 assert.equal(evaluateDeploymentEnvironmentPlan({...base,environment:"preview",promotionEvidence:evidence},now).reason,"INVALID_DEPLOYMENT_PLAN");
 const hidden={...base};
 Object.defineProperty(hidden,"extra",{value:true,enumerable:false});
 assert.equal(evaluateDeploymentEnvironmentPlan(hidden,now).reason,"INVALID_DEPLOYMENT_PLAN");
 const symbolized={...base,[Symbol("extra")]:true};
 assert.equal(evaluateDeploymentEnvironmentPlan(symbolized,now).reason,"INVALID_DEPLOYMENT_PLAN");
});


test("rejects proxy-backed deployment plans and nested variable arrays before traps execute",()=>{
 let invoked=false;
 const hostilePlan=new Proxy(base,{ownKeys(){invoked=true;throw new Error("plan trap");}});
 assert.equal(evaluateDeploymentEnvironmentPlan(hostilePlan,now).reason,"INVALID_DEPLOYMENT_PLAN");
 const hostileVariables=new Proxy(base.variables,{get(){invoked=true;throw new Error("variables trap");}});
 assert.equal(evaluateDeploymentEnvironmentPlan({...base,variables:hostileVariables},now).reason,"INVALID_DEPLOYMENT_PLAN");
 assert.equal(invoked,false);
});

test("rejects accessor-backed deployment fields and variable entries without invoking getters",()=>{
 let invoked=false;
 const accessorPlan={...base};
 Object.defineProperty(accessorPlan,"projectId",{enumerable:true,get(){invoked=true;throw new Error("project getter");}});
 assert.equal(evaluateDeploymentEnvironmentPlan(accessorPlan,now).reason,"INVALID_DEPLOYMENT_PLAN");
 const variable={key:"PUBLIC_API_URL",kind:"literal"};
 Object.defineProperty(variable,"value",{enumerable:true,get(){invoked=true;throw new Error("variable getter");}});
 assert.equal(evaluateDeploymentEnvironmentPlan({...base,variables:[variable]},now).reason,"INVALID_DEPLOYMENT_PLAN");
 assert.equal(invoked,false);
});
