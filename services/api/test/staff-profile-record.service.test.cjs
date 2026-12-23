const test = require("node:test");
const assert = require("node:assert/strict");
const { BadRequestException, ConflictException, NotFoundException } = require("@nestjs/common");
const { StaffProfileRecordService } = require("../dist/people/staff-profile-record.service");
function setup({ existing = null, staff = true } = {}) {
 const state={profile:existing,events:[],writes:0}; const authorizationCalls=[];
 const collections={forCollection(name){
  if(name==="tenant_staff_profiles") return {
   findOne:async f=>state.profile&&state.profile.staffId===f.staffId?state.profile:null,
   insertOne:async doc=>{state.profile=doc;state.writes++;},
   updateOne:async(f,u)=>{if(!state.profile||state.profile.staffId!==f.staffId||state.profile.version!==f.version)return{modifiedCount:0};Object.assign(state.profile,u.$set);state.profile.version+=u.$inc.version;state.writes++;return{modifiedCount:1};}
  };
  if(name==="tenant_resource_registry") return {findOne:async()=>staff?{resourceId:"staff-001",resourceType:"staff",status:"active"}:null};
  throw new Error("Unexpected collection "+name);
 }};
 const tenant={tenantId:"tenant-a",subjectId:"registrar-1",require(){return this;}};
 return {service:new StaffProfileRecordService({withTransaction:async cb=>cb({})},tenant,{assertCurrentAllowed:(...args)=>authorizationCalls.push(args)},{append:async event=>state.events.push(event)},collections),state,authorizationCalls};
}
const command={displayName:"Ada Lovelace",preferredName:"Ada",workEmail:"ada@example.org",workPhone:"+1 514 555 0100",jobTitle:"Professor",requestId:"staff-profile-1",expectedVersion:0};
test("creates tenant-bound staff profile and appends outbox event",async()=>{const{service,state}=setup();const result=await service.update("staff-001",command);assert.equal(result.tenantId,"tenant-a");assert.equal(result.version,1);assert.equal(state.events[0].eventType,"people.staff.profile.created");});
test("requires an active staff resource in the active tenant",async()=>{const{service}=setup({staff:false});await assert.rejects(service.update("staff-001",command),NotFoundException);});
test("enforces explicit staff profile permissions on read and write",async()=>{const{service,authorizationCalls}=setup();await service.update("staff-001",command);assert.equal(authorizationCalls[0][1],"people.staff.profile.manage");const{service:reader,authorizationCalls:reads}=setup({existing:{_id:"p",tenantId:"tenant-a",staffId:"staff-001",displayName:"Ada",preferredName:null,workEmail:null,workPhone:null,jobTitle:null,version:1,updatedAt:new Date()}});await reader.get("staff-001");assert.equal(reads[0][1],"people.staff.profile.read");});
test("replays idempotent commands without a second write or event",async()=>{const{service,state}=setup();await service.update("staff-001",command);const result=await service.update("staff-001",command);assert.equal(result.version,1);assert.equal(state.writes,1);assert.equal(state.events.length,1);});
test("rejects request ID reuse with a different payload",async()=>{const{service}=setup();await service.update("staff-001",command);await assert.rejects(service.update("staff-001",{...command,displayName:"Augusta"}),ConflictException);});
test("rejects stale and missing expected versions",async()=>{const{service}=setup();await service.update("staff-001",command);await assert.rejects(service.update("staff-001",{...command,requestId:"staff-profile-2",expectedVersion:0}),ConflictException);await assert.rejects(service.update("staff-001",{...command,requestId:"staff-profile-3",expectedVersion:undefined}),ConflictException);});
test("validates hostile input before persistence",async()=>{const{service,state}=setup();let invoked=false;const unsafe={...command};Object.defineProperty(unsafe,"displayName",{enumerable:true,get(){invoked=true;return"Ada";}});await assert.rejects(service.update("staff-001",unsafe),BadRequestException);assert.equal(invoked,false);await assert.rejects(service.update("staff-001",{...command,workEmail:"invalid"}),BadRequestException);await assert.rejects(service.update("staff-001",{...command,workPhone:"call me"}),BadRequestException);assert.equal(state.writes,0);});
\ntest("binds idempotency replay to the original optimistic version",async()=>{const{service,state}=setup();await service.update("staff-001",command);await assert.rejects(service.update("staff-001",{...command,expectedVersion:1}),ConflictException);assert.equal(state.writes,1);assert.equal(state.events.length,1);});\n