const test=require("node:test");
const assert=require("node:assert/strict");
const {ConflictException,ForbiddenException,BadRequestException}=require("@nestjs/common");
const {PlatformHostingProviderService}=require("../dist/platform-admin/platform-hosting-provider.service");
const manifest={providerId:"aws",version:"1.0.0",status:"draft",regions:["eu-west-1"],resourceTypes:["api-service","worker"],capabilities:["provision","backup"],credentialRef:"vault://ulms/providers/aws/prod",publishedAt:"2026-12-01T00:00:00Z"};
function setup({duplicate=false}={}){
 const calls={authorization:0,inserts:[],audits:[],lists:[]};
 const mongo={withTransaction:async fn=>fn({inTransaction:()=>true})};
 const access={authorizeHosting:async()=>{calls.authorization++;return {authorized:true};}};
 const repository={insert:async(record,session)=>{if(duplicate)throw {code:11000};calls.inserts.push({record,session});},list:async(offset,limit,session)=>{calls.lists.push({offset,limit,session});return [];}};
 const audit={appendAudit:async(event,session)=>calls.audits.push({event,session})};
 return {service:new PlatformHostingProviderService(mongo,access,repository,audit),calls};
}
const principal={subjectId:"platform-admin-1"};
test("registers only a validated provider manifest and atomically audits the platform action",async()=>{
 const {service,calls}=setup();const result=await service.register({principal,requestId:"req-001",manifest});
 assert.deepEqual(result,{registered:true,providerId:"aws",version:"1.0.0"});
 assert.equal(calls.authorization,1);assert.equal(calls.inserts.length,1);assert.equal(calls.audits.length,1);
 assert.equal(calls.inserts[0].record.credentialRef,manifest.credentialRef);
 assert.equal(calls.audits[0].event.actorId,principal.subjectId);assert.equal(calls.audits[0].event.outcome,"SUCCESS");
 assert.equal(calls.inserts[0].session,calls.audits[0].session);
 assert.equal(Object.hasOwn(calls.inserts[0].record,"accessToken"),false);
});
test("requires a verified platform actor and authorization before registry access",async()=>{
 const {service,calls}=setup();await assert.rejects(service.register({principal:undefined,manifest}),e=>e instanceof ForbiddenException);
 assert.equal(calls.authorization,0);assert.equal(calls.inserts.length,0);
});
test("rejects malformed or raw-secret manifests without persistence",async()=>{
 const {service,calls}=setup();await assert.rejects(service.register({principal,manifest:{...manifest,credentialRef:"raw-secret"}}),e=>e instanceof BadRequestException);
 assert.equal(calls.inserts.length,0);assert.equal(calls.audits.length,0);
});
test("maps duplicate provider identifiers to a conflict",async()=>{
 const {service}=setup({duplicate:true});await assert.rejects(service.register({principal,manifest}),e=>e instanceof ConflictException);
});
test("lists a bounded authorized provider inventory",async()=>{
 const {service,calls}=setup();const result=await service.list({principal,limit:"25",offset:"5"});
 assert.deepEqual(result,{items:[],limit:25,offset:5});assert.equal(calls.authorization,1);assert.deepEqual({offset:calls.lists[0].offset,limit:calls.lists[0].limit},{offset:5,limit:25});
});
test("rejects invalid pagination before reading the registry",async()=>{
 const {service,calls}=setup();await assert.rejects(service.list({principal,limit:"1000"}),e=>e instanceof BadRequestException);
 assert.equal(calls.lists.length,0);
});

test("refuses direct provider activation or suspension during registration",async()=>{
 const {service,calls}=setup();
 await assert.rejects(service.register({principal,manifest:{...manifest,status:"active"}}),e=>e instanceof BadRequestException);
 await assert.rejects(service.register({principal,manifest:{...manifest,status:"suspended"}}),e=>e instanceof BadRequestException);
 assert.equal(calls.inserts.length,0);assert.equal(calls.audits.length,0);
});
test("persists new provider registrations only in draft status",async()=>{
 const {service,calls}=setup();await service.register({principal,manifest});
 assert.equal(calls.inserts[0].record.status,"draft");
});
