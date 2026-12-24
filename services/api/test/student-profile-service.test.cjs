const test = require("node:test");
const assert = require("node:assert/strict");
const { BadRequestException, ConflictException, NotFoundException } = require("@nestjs/common");
const { StudentProfileService } = require("../dist/people/student-profile.service");
function context() { return { tenantId: "tenant-a", subjectId: "registrar-1", require() { return this; } }; }
function setup({ existing = null, student = true, link = null, membership = true } = {}) {
  const state = { profile: existing, events: [], writes: 0 };
  const authorizationCalls = [];
  const collections = { forCollection(name) {
    if (name === "tenant_student_profiles") return {
      findOne: async f => state.profile && state.profile.studentId === f.studentId ? state.profile : null,
      insertOne: async doc => { state.profile = doc; state.writes++; },
      updateOne: async (f,u) => { if (!state.profile || state.profile.studentId !== f.studentId || state.profile.version !== f.version) return { modifiedCount: 0 }; Object.assign(state.profile,u.$set); state.profile.version += u.$inc.version; state.writes++; return { modifiedCount: 1 }; }
    };
    if (name === "tenant_student_identity_links") return { findOne: async () => link };
    if (name === "tenant_resource_registry") return { findOne: async () => student ? { resourceId: "student-1" } : null };
    if (name === "tenant_memberships") return { findOne: async () => membership ? { subjectId: "registrar-1", status: "active" } : null };
    throw new Error("Unexpected collection " + name);
  }};
  return { service: new StudentProfileService({ withTransaction: async cb => cb({}) }, context(), { assertCurrentAllowed: (...args) => authorizationCalls.push(args) }, { append: async event => state.events.push(event) }, collections), state, authorizationCalls };
}
const command = { studentId: "student-1", legalGivenName: "Ada", legalFamilyName: "Lovelace", requestId: "profile-write-1", expectedVersion: 0 };
test("creates a tenant-bound profile and appends its outbox event", async () => { const {service,state}=setup(); const result=await service.update(command); assert.equal(result.tenantId,"tenant-a"); assert.equal(result.version,1); assert.equal(state.events[0].eventType,"people.student.profile.created"); });
test("rejects stale profile versions and missing expected versions", async () => { const current={_id:"p",tenantId:"tenant-a",studentId:"student-1",status:"ACTIVE",legalGivenName:"Ada",legalFamilyName:"Lovelace",preferredName:null,email:null,phone:null,dateOfBirth:null,version:2,lastRequestId:"old",lastCommandHash:"a".repeat(64),createdBy:"registrar-1",updatedBy:"registrar-1",createdAt:new Date(),updatedAt:new Date()}; const {service}=setup({existing:current}); await assert.rejects(service.update({...command,expectedVersion:1}),ConflictException); await assert.rejects(service.update({...command,expectedVersion:undefined}),ConflictException); });
test("replays an identical idempotency request without writing twice", async () => { const {service,state}=setup(); await service.update(command); const writes=state.writes; const replay=await service.update(command); assert.equal(replay.version,1); assert.equal(state.writes,writes); assert.equal(state.events.length,1); });
test("rejects request id reuse with a different payload", async () => { const {service}=setup(); await service.update(command); await assert.rejects(service.update({...command,legalGivenName:"Augusta"}),ConflictException); });
test("validates email, phone and calendar date before persistence", async () => { const {service,state}=setup(); await assert.rejects(service.update({...command,email:"invalid"}),BadRequestException); await assert.rejects(service.update({...command,phone:"call me"}),BadRequestException); await assert.rejects(service.update({...command,dateOfBirth:"2001-02-29"}),BadRequestException); assert.equal(state.writes,0); });
test("accepts bounded email addresses with valid domain labels", async () => { const {service}=setup(); const result=await service.update({...command,email:"ada.lovelace+ulms@example.edu"}); assert.equal(result.email,"ada.lovelace+ulms@example.edu"); });
test("rejects malformed or oversized email addresses without regex backtracking", async () => {
  const {service,state}=setup();
  for (const email of ["@example.edu","ada@@example.edu","ada@example","ada@.example.edu","ada@example..edu","ada@-example.edu","ada@example-.edu","ada@exa_mple.edu","ada @example.edu",".ada@example.edu","ada.@example.edu","ada..lovelace@example.edu","ada(comment)@example.edu","a".repeat(245)+"@example.edu"]) {
    await assert.rejects(service.update({...command,requestId:"email-check-"+state.writes,email}),BadRequestException);
  }
  const adversarial = "!@!." + "!.".repeat(100) + "!";
  await assert.rejects(service.update({...command,requestId:"email-adversarial",email:adversarial}),BadRequestException);
  assert.equal(state.writes,0);
});
test("requires an active student registry record", async () => { const {service}=setup({student:false}); await assert.rejects(service.update(command),NotFoundException); });
test("self profile resolves the active tenant identity link", async () => { const existing={_id:"p",tenantId:"tenant-a",studentId:"student-1",status:"ACTIVE",legalGivenName:"Ada",legalFamilyName:"Lovelace",preferredName:null,email:null,phone:null,dateOfBirth:null,version:1,lastRequestId:"old",lastCommandHash:"b".repeat(64),createdBy:"registrar-1",updatedBy:"registrar-1",createdAt:new Date(),updatedAt:new Date()}; const {service}=setup({existing,link:{studentResourceId:"student-1"}}); assert.equal((await service.getMine()).studentId,"student-1"); });
test("self profile requires active membership and an active linked student resource", async () => {
  const { service: noMembership } = setup({ link: { studentResourceId: "student-1" }, membership: false });
  await assert.rejects(noMembership.getMine(), NotFoundException);
  const { service: inactiveStudent } = setup({ link: { studentResourceId: "student-1" }, student: false });
  await assert.rejects(inactiveStudent.getMine(), NotFoundException);
});
test("self-service update resolves the authenticated student and requires the self-manage permission", async () => {
  const { service, state, authorizationCalls } = setup({ link: { studentResourceId: "student-1" } });
  const result = await service.updateMine({
    legalGivenName: "Ada",
    legalFamilyName: "Lovelace",
    requestId: "self-profile-write-1",
    expectedVersion: 0
  });
  assert.equal(result.studentId, "student-1");
  assert.equal(result.version, 1);
  assert.equal(state.events[0].eventType, "people.student.profile.created");
  assert.equal(authorizationCalls[0][0].id, "student-1");
  assert.equal(authorizationCalls[0][1], "people.student.profile.self.manage");
});
test("self-service update fails closed when active membership or identity link is missing", async () => {
  const { service: noMembership } = setup({ membership: false, link: { studentResourceId: "student-1" } });
  await assert.rejects(noMembership.updateMine({ ...command, studentId: undefined }), NotFoundException);
  const { service: noLink } = setup({ link: null });
  await assert.rejects(noLink.updateMine({ ...command, studentId: undefined }), NotFoundException);
});
test("allows optional profile fields to be cleared", async () => {
  const { service } = setup();
  await service.update({ ...command, dateOfBirth: "1990-01-01" });
  const updated = await service.update({
    ...command,
    requestId: "profile-clear-optional-fields",
    expectedVersion: 1,
    preferredName: "",
    email: "",
    phone: "",
    dateOfBirth: ""
  });
  assert.equal(updated.version, 2);
  assert.equal(updated.preferredName, null);
  assert.equal(updated.email, null);
  assert.equal(updated.phone, null);
  assert.equal(updated.dateOfBirth, null);
});


test("rejects unsupported, hidden, inherited and accessor-backed student profile fields", async () => {
  const { service, state } = setup();
  await assert.rejects(service.update({ ...command, tenantId: "tenant-b" }), BadRequestException);
  const hidden = { ...command };
  Object.defineProperty(hidden, "studentId", { value: "student-1", enumerable: false });
  await assert.rejects(service.update(hidden), BadRequestException);
  const inherited = Object.assign(Object.create({ tenantId: "tenant-b" }), command);
  await assert.rejects(service.update(inherited), BadRequestException);
  const symbol = { ...command, [Symbol("hidden")]: "value" };
  await assert.rejects(service.update(symbol), BadRequestException);
  let invoked = false;
  const accessor = { ...command };
  Object.defineProperty(accessor, "legalGivenName", { enumerable: true, get() { invoked = true; return "Ada"; } });
  await assert.rejects(service.update(accessor), BadRequestException);
  assert.equal(invoked, false);
  assert.equal(state.writes, 0);
});

test("fails closed on hostile student profile proxy reflection and snapshots without invoking proxy getters", async () => {
  const { service } = setup();
  const hostile = new Proxy({ ...command }, { ownKeys() { throw new Error("reflection blocked"); } });
  await assert.rejects(service.update(hostile), BadRequestException);
  const safeProxy = new Proxy({ ...command }, {
    get(target, property, receiver) {
      if (property === "legalGivenName") throw new Error("caller getter must not run");
      return Reflect.get(target, property, receiver);
    }
  });
  const result = await service.update(safeProxy);
  assert.equal(result.legalGivenName, "Ada");
});

test("trusted student path identity cannot be overridden by request body", async () => {
  const { service, state } = setup();
  await assert.rejects(service.updateForStudent("student-1", { ...command, studentId: "student-2" }), BadRequestException);
  assert.equal(state.writes, 0);
});

test("fails closed on revoked proxy student profile commands", async () => {
  const { service } = setup();
  const revoked = Proxy.revocable({ ...command }, {});
  revoked.revoke();
  await assert.rejects(service.update(revoked.proxy), BadRequestException);
});
