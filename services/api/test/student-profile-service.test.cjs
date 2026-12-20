const test = require("node:test");
const assert = require("node:assert/strict");
const { StudentProfileService } = require("../dist/people/student-profile.service");

function fixture({ existing = null, membership = { tenantId: "tenant-a", subjectId: "auth-subject-1", status: "active" }, identityLink = { tenantId: "tenant-a", subjectId: "auth-subject-1", studentResourceId: "student-1", status: "ACTIVE" } } = {}) {
  const context = { require: () => ({ tenantId: "tenant-a", subjectId: "registrar-1" }) };
  let current = existing;
  const writes = [];
  const profileCollection = {
    findOne: async () => current,
    insertOne: async doc => { current = doc; writes.push({ kind: "insert", doc }); },
    updateOne: async (filter, update) => { writes.push({ kind: "update", filter, update }); current = { ...current, ...update.$set }; return { modifiedCount: 1 }; }
  };
  const membershipCollection = { findOne: async () => membership };
  const collections = { forCollection: name => name === "tenant_student_profiles" ? profileCollection : membershipCollection };
  const events = [];
  const mongo = { withTransaction: callback => callback({ id: "session" }) };
  const authorization = { assertCurrentAllowed: () => undefined };
  const outbox = { append: async (event, session) => { events.push({ event, session }); } };
  return { service: new StudentProfileService(mongo, context, authorization, collections, outbox), writes, events, get current() { return current; } };
}
const payload = { legalGivenName: "Ada", legalFamilyName: "Lovelace", email: "ADA@example.edu", expectedVersion: 0, requestId: "req-1" };

test("resolves academic student resource IDs through tenant identity links before verifying active membership", async () => {
  const f = fixture();
  const result = await f.service.save("student-1", payload);
  assert.equal(result.tenantId, "tenant-a"); assert.equal(result.status, "PENDING"); assert.equal(result.version, 1);
  assert.equal(f.writes[0].kind, "insert"); assert.equal(f.current.email, "ada@example.edu");
  assert.equal(f.events[0].event.eventType, "people.student-profile.created"); assert.equal(f.events[0].session.id, "session");
});

test("replays the same request id without creating a duplicate event", async () => {
  const f = fixture();
  await f.service.save("student-1", payload);
  const firstEvents = f.events.length;
  const replay = await f.service.save("student-1", payload);
  assert.equal(replay.version, 1); assert.equal(f.events.length, firstEvents);
});

test("rejects request id reuse with different profile content", async () => {
  const f = fixture();
  await f.service.save("student-1", payload);
  await assert.rejects(f.service.save("student-1", { ...payload, legalGivenName: "Augusta" }), /requestId/);
});

test("requires optimistic version for an existing profile", async () => {
  const f = fixture();
  await f.service.save("student-1", payload);
  await assert.rejects(f.service.save("student-1", { ...payload, requestId: "req-2" }), /changed before this update/);
});

test("updates only the current tenant profile and advances version", async () => {
  const f = fixture();
  await f.service.save("student-1", payload);
  const result = await f.service.save("student-1", { ...payload, expectedVersion: 1, requestId: "req-2", preferredName: "Ada" });
  assert.equal(result.version, 2); assert.equal(f.writes.at(-1).kind, "update");
  assert.equal(f.events.at(-1).event.eventType, "people.student-profile.updated");
});

test("rejects invalid personal data and unknown fields", async () => {
  const f = fixture();
  await assert.rejects(f.service.save("student-1", { ...payload, email: "bad" }), /email/);
  await assert.rejects(f.service.save("student-1", { ...payload, phone: "call me" }), /phone/);
  await assert.rejects(f.service.save("student-1", { ...payload, dateOfBirth: "2001-02-29" }), /calendar date/);
  await assert.rejects(f.service.save("student-1", { ...payload, unexpected: true }), /unsupported fields/);
});

test("rejects inactive or missing student memberships", async () => {
  const f = fixture({ membership: null });
  await assert.rejects(f.service.save("student-1", payload), /active student membership/);
  assert.equal(f.writes.length, 0); assert.equal(f.events.length, 0);
});
\n\ntest("rejects an identity link whose subject has no active tenant membership", async () => {\n  const f = fixture({ membership: null });\n  await assert.rejects(f.service.save("student-1", payload), /linked student does not have an active membership/);\n  assert.equal(f.writes.length, 0); assert.equal(f.events.length, 0);\n});\n