const test = require("node:test");
const assert = require("node:assert/strict");
const { ForbiddenException, BadRequestException } = require("@nestjs/common");
const { TenantContextService } = require("../dist/tenancy/tenant-context.service");
const { AuthorizationService } = require("../dist/authorization/authorization.service");
const { AnalyticsService } = require("../dist/analytics/analytics.service");
const { TenantMongoCollectionFactory } = require("../dist/tenancy/tenant-mongo-collection.factory");

function setup(permissions=["analytics.report.read"]) {
  const tenant = new TenantContextService();
  const calls=[];
  const rows=[
    {_id:{resourceType:"student",status:"active"},count:12},
    {_id:{resourceType:"student",status:"archived"},count:2},
    {_id:{resourceType:"course_offering",status:"active"},count:3},
    {_id:{resourceType:"unknown",status:"active"},count:900},
    {_id:{resourceType:"staff",status:"invalid"},count:4}
  ];
  const factory={forCollection:name=>({
    aggregate:pipeline=>({toArray:async()=>{
      calls.push({name,pipeline});
      if(pipeline.some(stage=>stage.$group?._id?.resourceType==="$resourceType"))return rows;
      return [{_id:"offering-1",activeEnrollments:8},{_id:"offering-2",activeEnrollments:3},{_id:12,activeEnrollments:4}];
    }})
  })};
  const service=new AnalyticsService(tenant,new AuthorizationService(tenant),factory);
  const principal={subjectId:"analyst-1",tenantIds:["university-a"],permissions};
  const run=fn=>tenant.run({tenantId:"university-a",subjectId:"analyst-1",principal},fn);
  return {service,run,calls};
}

test("operational summary aggregates bounded resource counts and filters unsupported source values",async()=>{
  const {service,run,calls}=setup();
  const result=await run(()=>service.operationalSummary());
  assert.equal(result.totals.student,14);
  assert.equal(result.totals.course_offering,3);
  assert.equal(result.totals.staff,0);
  assert.equal(result.byStatus.length,3);
  assert.equal(calls[0].name,"tenant_resource_registry");
  assert.deepEqual(calls[0].pipeline[0],{ $match:{resourceType:{$in:["student","enrollment","staff","course_offering","academic_program","organization","department","faculty"]}} });
});

test("enrollment report groups only active enrollments and bounds result limits",async()=>{
  const {service,run,calls}=setup();
  const result=await run(()=>service.enrollmentByOffering("10"));
  assert.deepEqual(result.items,[{courseOfferingId:"offering-1",activeEnrollments:8},{courseOfferingId:"offering-2",activeEnrollments:3}]);
  assert.equal(result.limit,10);
  assert.deepEqual(calls[0].pipeline[0],{ $match:{resourceType:"enrollment",status:"active",parentResourceId:{$type:"string"}} });
  await assert.rejects(run(()=>service.enrollmentByOffering("101")),BadRequestException);
  await assert.rejects(run(()=>service.enrollmentByOffering("1.5")),BadRequestException);
});

test("reports require explicit tenant-scoped analytics permission",async()=>{
  const denied=setup([]);
  await assert.rejects(denied.run(()=>denied.service.operationalSummary()),ForbiddenException);
  await assert.rejects(denied.run(()=>denied.service.enrollmentByOffering()),ForbiddenException);
});

test("real tenant collection boundary prepends trusted tenant scope to report aggregations",async()=>{
  const tenant=new TenantContextService();
  let capturedPipeline;
  const collection={
    aggregate:pipeline=>{capturedPipeline=pipeline;return {toArray:async()=>[]};}
  };
  const mongo={db:{collection:()=>collection}};
  const factory=new TenantMongoCollectionFactory(mongo,tenant);
  const service=new AnalyticsService(tenant,new AuthorizationService(tenant),factory);
  const principal={subjectId:"analyst-1",tenantIds:["university-a"],permissions:["analytics.report.read"]};
  await tenant.run({tenantId:"university-a",subjectId:"analyst-1",principal},()=>service.operationalSummary());
  assert.deepEqual(capturedPipeline[0],{$match:{tenantId:"university-a"}});
  assert.deepEqual(capturedPipeline[1],{$match:{resourceType:{$in:["student","enrollment","staff","course_offering","academic_program","organization","department","faculty"]}}});
});

 
test("programme enrollment analytics joins only active offerings and programmes within the trusted tenant",async()=>{
  const tenant=new TenantContextService();
  let captured;
  const factory={forCollection:name=>({aggregate:pipeline=>({toArray:async()=>{
    captured={name,pipeline};
    return [{_id:"program-1",programName:"Applied Sciences",activeEnrollments:24,activeOfferings:3}];
  }})})};
  const service=new AnalyticsService(tenant,new AuthorizationService(tenant),factory);
  const principal={subjectId:"analyst-1",tenantIds:["university-a"],permissions:["analytics.report.read"]};
  const result=await tenant.run({tenantId:"university-a",subjectId:"analyst-1",principal},()=>service.enrollmentByProgram("25"));
  assert.deepEqual(result.items,[{programId:"program-1",programName:"Applied Sciences",activeEnrollments:24,activeOfferings:3}]);
  assert.equal(result.limit,25);
  assert.equal(captured.name,"tenant_resource_registry");
  assert.deepEqual(captured.pipeline[0],{$match:{tenantId:"university-a"}});
  const lookups=captured.pipeline.filter(stage=>stage.$lookup);
  assert.equal(lookups.length,2);
  for(const lookup of lookups){
    const match=lookup.$lookup.pipeline.find(stage=>stage.$match);
    assert.ok(JSON.stringify(match).includes("$$tenantId"));
    assert.ok(JSON.stringify(match).includes("$$"));
  }
  await assert.rejects(tenant.run({tenantId:"university-a",subjectId:"analyst-1",principal},()=>service.enrollmentByProgram("101")),BadRequestException);
});

test("programme enrollment analytics denies callers without analytics permission",async()=>{
  const {service,run}=setup([]);
  await assert.rejects(run(()=>service.enrollmentByProgram()),ForbiddenException);
});
