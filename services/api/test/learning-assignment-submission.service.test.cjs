const test = require("node:test");
const assert = require("node:assert/strict");
const { ForbiddenException, ConflictException } = require("@nestjs/common");
const { LearningService } = require("../dist/learning/learning.service");

function harness({ dueAt, enrolled = true, current = null } = {}) {
  const calls = { inserts: [], updates: [], events: [] };
  const now = new Date("2026-12-20T10:00:00.000Z");
  const assignment = { _id:"a1", tenantId:"t1", courseOfferingId:"o1", title:"Essay",
    instructions:"Write", status:"published", ...(dueAt ? {dueAt}:{}),
    createdBy:"teacher1", createdAt:now, updatedAt:now };
  const collections = {
    tenant_memberships: { findOne: async () => ({tenantId:"t1",subjectId:"s1",status:"active",roles:["student"]}) },
    tenant_student_identity_links: { find: () => ({limit(){return this;},toArray:async()=>[
      {tenantId:"t1",subjectId:"s1",studentResourceId:"st1",status:"ACTIVE",linkedAt:now,linkedBy:"registrar"}
    ]}) },
    tenant_resource_registry: { findOne: async f => f.resourceType==="student"
      ? {tenantId:"t1",resourceType:"student",resourceId:"st1",status:"active"}
      : f.resourceType==="enrollment" && enrolled
        ? {tenantId:"t1",resourceType:"enrollment",studentResourceId:"st1",parentResourceId:"o1",status:"active"} : null },
    learning_assignments: { findOne: async f => f.status==="published" ? assignment : null },
    learning_submissions: {
      findOne: async () => current,
      insertOne: async d => {calls.inserts.push(d);},
      updateOne: async (f,u) => {calls.updates.push({f,u});return {modifiedCount:1};}
    }
  };
  const service = new LearningService(
    {withTransaction:fn=>fn({tx:true})},
    {require:()=>({tenantId:"t1",subjectId:"s1"})},
    {assertCurrentAllowed:()=>{}},
    {append:async(e,s)=>{calls.events.push({e,s});return "event";}},
    {forCollection:n=>collections[n]}
  );
  return {service,calls};
}

test("creates first submission for an active student and enrolment with transactional outbox",async()=>{
 const {service,calls}=harness();
 const result=await service.submit("a1",{responseText:" answer "});
 assert.equal(result.responseText,"answer");
 assert.equal(result.attempt,1);
 assert.equal(calls.inserts.length,1);
 assert.equal(calls.events[0].e.eventType,"learning.assignment.submitted");
 assert.equal(calls.events[0].s.tx,true);
});

test("rejects a student without active enrolment",async()=>{
 const {service,calls}=harness({enrolled:false});
 await assert.rejects(service.submit("a1",{responseText:"answer"}),ForbiddenException);
 assert.equal(calls.inserts.length,0);
 assert.equal(calls.events.length,0);
});

test("rejects a submission after the due date",async()=>{
 const {service,calls}=harness({dueAt:new Date("2026-12-20T09:00:00.000Z")});
 await assert.rejects(service.submit("a1",{responseText:"answer"}),ConflictException);
 assert.equal(calls.inserts.length,0);
 assert.equal(calls.events.length,0);
});

test("resubmission increments attempt and uses compare-and-set",async()=>{
 const current={_id:"sub1",tenantId:"t1",assignmentId:"a1",courseOfferingId:"o1",
 studentResourceId:"st1",studentSubjectId:"s1",responseText:"old",status:"returned",
 attempt:1,createdAt:new Date("2026-12-19T00:00:00Z"),updatedAt:new Date("2026-12-19T01:00:00Z")};
 const {service,calls}=harness({current});
 const result=await service.submit("a1",{responseText:"new"});
 assert.equal(result.attempt,2);
 assert.equal(calls.updates.length,1);
 assert.deepEqual(calls.updates[0].f,{_id:"sub1",updatedAt:current.updatedAt});
 assert.equal(calls.events[0].e.payload.attempt,2);
});

test("reviewed submission cannot be overwritten",async()=>{
 const current={_id:"sub1",tenantId:"t1",assignmentId:"a1",courseOfferingId:"o1",
 studentResourceId:"st1",studentSubjectId:"s1",responseText:"graded",status:"reviewed",
 attempt:1,createdAt:new Date("2026-12-19T00:00:00Z"),updatedAt:new Date("2026-12-19T01:00:00Z")};
 const {service,calls}=harness({current});
 await assert.rejects(service.submit("a1",{responseText:"overwrite"}),ConflictException);
 assert.equal(calls.updates.length,0);
 assert.equal(calls.events.length,0);
});
