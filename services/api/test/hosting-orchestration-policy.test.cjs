const test=require("node:test");
const assert=require("node:assert/strict");
const {createHostingProviderManifest,evaluateHostingProvisioningPlan}=require("../dist/integrations/hosting-orchestration-policy");
const provider={providerId:"aws",version:"1.0.0",status:"active",regions:["eu-west-1","eu-central-1"],resourceTypes:["api-service","worker","mongodb-cluster","object-storage"],capabilities:["provision","scale","backup","restore","network-policy"],credentialRef:"vault://ulms/providers/aws/prod",publishedAt:"2026-12-01T00:00:00Z"};
const plan={planId:"tenant-api-prod",revision:2,tenantId:"tenant-01",environment:"production",resourceType:"api-service",region:"eu-west-1",capability:"provision",artifactSha256:"a".repeat(64),configRevision:4,status:"approved",createdBy:"author-01",approvedBy:"approver-02",executedBy:"operator-03",approvedAt:"2026-12-22T11:55:00Z",estimatedMonthlyCostUsd:240,monthlyBudgetUsd:500,dataClassification:"confidential",backupEnabled:true,recoveryPointHours:4,networkIsolation:true,demoDataEnabled:false,idempotencyKey:"request_1234567890ab"};
const context={tenantId:"tenant-01",asOf:"2026-12-22T12:00:00Z"};

test("creates immutable provider manifest with secret-reference-only credentials",()=>{
 const m=createHostingProviderManifest(provider);
 assert.equal(Object.isFrozen(m),true);assert.equal(Object.isFrozen(m.regions),true);
 assert.equal(m.credentialRef,provider.credentialRef);
});
test("rejects raw credentials, duplicate capabilities and unknown provider resources",()=>{
 assert.throws(()=>createHostingProviderManifest({...provider,credentialRef:"plain-secret"}));
 assert.throws(()=>createHostingProviderManifest({...provider,capabilities:["provision","provision"]}));
 assert.throws(()=>createHostingProviderManifest({...provider,resourceTypes:["root-shell"]}));
});
test("allows a tenant-bound production plan with approved budget and recovery controls",()=>{
 const result=evaluateHostingProvisioningPlan(createHostingProviderManifest(provider),plan,context);
 assert.equal(result.allowed,true);assert.equal(result.budgetRemainingUsd,260);assert.equal(result.credentialConfigured,true);
});
test("fails closed on tenant mismatch, unsupported region, resource or capability",()=>{
 const m=createHostingProviderManifest(provider);
 assert.equal(evaluateHostingProvisioningPlan(m,plan,{...context,tenantId:"tenant-02"}).reason,"TENANT_SCOPE_MISMATCH");
 assert.equal(evaluateHostingProvisioningPlan(m,{...plan,region:"us-east-1"},context).reason,"REGION_UNSUPPORTED");
 assert.equal(evaluateHostingProvisioningPlan(m,{...plan,resourceType:"queue"},context).reason,"RESOURCE_UNSUPPORTED");
 assert.equal(evaluateHostingProvisioningPlan(m,{...plan,capability:"restore"},context).allowed,true);
});
test("enforces cost ceiling and independent fresh production approval",()=>{
 const m=createHostingProviderManifest(provider);
 assert.equal(evaluateHostingProvisioningPlan(m,{...plan,estimatedMonthlyCostUsd:600},context).reason,"COST_BUDGET_EXCEEDED");
 assert.equal(evaluateHostingProvisioningPlan(m,{...plan,approvedBy:"author-01"},context).reason,"APPROVAL_NOT_INDEPENDENT");
 assert.equal(evaluateHostingProvisioningPlan(m,{...plan,approvedAt:"2026-12-22T11:00:00Z"},context).reason,"APPROVAL_EXPIRED");
});
test("production requires network isolation, backup and no demo data",()=>{
 const m=createHostingProviderManifest(provider);
 assert.equal(evaluateHostingProvisioningPlan(m,{...plan,networkIsolation:false},context).reason,"NETWORK_ISOLATION_REQUIRED");
 assert.equal(evaluateHostingProvisioningPlan(m,{...plan,backupEnabled:false},context).reason,"BACKUP_POLICY_REQUIRED");
 assert.equal(evaluateHostingProvisioningPlan(m,{...plan,demoDataEnabled:true},context).reason,"PRODUCTION_DEMO_DATA_FORBIDDEN");
 assert.equal(evaluateHostingProvisioningPlan(m,{...plan,dataClassification:"restricted",recoveryPointHours:48},context).reason,"RECOVERY_OBJECTIVE_TOO_WEAK");
});
test("rejects draft, suspended and retired providers and unapproved plans",()=>{
 const m=createHostingProviderManifest(provider);
 assert.equal(evaluateHostingProvisioningPlan(createHostingProviderManifest({...provider,status:"draft"}),plan,context).reason,"PROVIDER_SUSPENDED");
 assert.equal(evaluateHostingProvisioningPlan(createHostingProviderManifest({...provider,status:"suspended"}),plan,context).reason,"PROVIDER_SUSPENDED");
 assert.equal(evaluateHostingProvisioningPlan(createHostingProviderManifest({...provider,status:"retired"}),plan,context).reason,"PROVIDER_SUSPENDED");
 assert.equal(evaluateHostingProvisioningPlan(m,{...plan,status:"draft"},context).reason,"PLAN_NOT_APPROVED");
});

test("rejects proxy-backed manifests, plans and contexts before invoking traps",()=>{
 let invoked=false;
 const hostileManifest=new Proxy(provider,{getPrototypeOf(){invoked=true;throw Error("trap");},ownKeys(){invoked=true;throw Error("trap");}});
 assert.throws(()=>createHostingProviderManifest(hostileManifest));
 const hostilePlan=new Proxy(plan,{getPrototypeOf(){invoked=true;throw Error("trap");}});
 assert.throws(()=>evaluateHostingProvisioningPlan(createHostingProviderManifest(provider),hostilePlan,context));
 const hostileContext=new Proxy(context,{ownKeys(){invoked=true;throw Error("trap");}});
 assert.throws(()=>evaluateHostingProvisioningPlan(createHostingProviderManifest(provider),plan,hostileContext));
 const hostileRegions=new Proxy(["eu-west-1"],{get(){invoked=true;throw Error("trap");}});
 assert.throws(()=>createHostingProviderManifest({...provider,regions:hostileRegions}));
 assert.equal(invoked,false);
});
test("rejects accessor, hidden and symbol-backed manifest fields without running getters",()=>{
 let invoked=false;
 const accessor={...provider};
 Object.defineProperty(accessor,"providerId",{enumerable:true,get(){invoked=true;return "aws";}});
 assert.throws(()=>createHostingProviderManifest(accessor));
 const hidden={...provider};
 Object.defineProperty(hidden,"internal",{enumerable:false,value:true});
 assert.throws(()=>createHostingProviderManifest(hidden));
 const symbolic={...provider};
 symbolic[Symbol("extra")]=true;
 assert.throws(()=>createHostingProviderManifest(symbolic));
 assert.equal(invoked,false);
});
