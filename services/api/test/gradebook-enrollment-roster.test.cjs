const test = require("node:test");
const assert = require("node:assert/strict");
const { ConflictException, NotFoundException } = require("@nestjs/common");
const { GradebookService } = require("../dist/academic/gradebook.service");

function harness({ rows = [], offering = true } = {}) {
  const calls = { offeringReads: [], offeringUpdates: [], rosterQueries: [], outbox: [], permissions: [] };
  const offeringCollection = {
    findOne: async (filter, session) => { calls.offeringReads.push({ filter, session }); return offering ? { _id: "offering-1", tenantId: "tenant-1", status: "active" } : null; },
    updateOne: async (filter, update, session) => { calls.offeringUpdates.push({ filter, update, session }); return { modifiedCount: 1 }; }
  };
  const resourceCollection = {
    find: (filter, session) => {
      calls.rosterQueries.push({ filter, session });
      return {
        sort() { return this; },
        limit(value) { calls.rosterLimit = value; return this; },
        async toArray() { return rows; }
      };
    }
  };
  const service = new GradebookService(
    { withTransaction: async callback => callback({ id: "session-1" }) },
    { require: () => ({ tenantId: "tenant-1", subjectId: "academic-operator" }) },
    { assertCurrentAllowed: (resource, action, policy) => calls.permissions.push({ resource, action, policy }) },
    { append: async (event, session) => { calls.outbox.push({ event, session }); return "outbox-1"; } },
    { forCollection: name => name === "academic_course_offerings" ? offeringCollection : resourceCollection }
  );
  return { service, calls };
}

test("Gradebook roster returns only active tenant enrollment identifiers and records a read event", async () => {
  const { service, calls } = harness({ rows: [
    { _id: "r-1", tenantId: "tenant-1", resourceType: "enrollment", resourceId: "enroll-1", displayName: "Private learner label", status: "active" },
    { _id: "r-2", tenantId: "tenant-1", resourceType: "enrollment", resourceId: "enroll-2", displayName: "Another private label", status: "active" }
  ] });
  const result = await service.listEnrollments("offering-1");
  assert.deepEqual(result, { items: [{ enrollmentId: "enroll-1" }, { enrollmentId: "enroll-2" }], limit: 200 });
  assert.equal(calls.rosterQueries.length, 1);
  assert.deepEqual(calls.rosterQueries[0].filter, {
    resourceType: "enrollment", status: "active",
    parentResourceType: "course_offering", parentResourceId: "offering-1"
  });
  assert.equal(calls.rosterQueries[0].session.id, "session-1");
  assert.equal(calls.rosterLimit, 201);
  assert.equal(calls.permissions.every(item => item.action === "academic.gradebook.roster.read"), true);
  assert.equal(calls.outbox[0].event.eventType, "academic.gradebook.roster.read");
  assert.equal(calls.outbox[0].event.payload.actorSubjectId, "academic-operator");
  assert.equal(calls.outbox[0].event.payload.enrollmentCount, 2);
  assert.equal(calls.outbox[0].session.id, "session-1");
  assert.equal(JSON.stringify(result).includes("Private learner label"), false);
});

test("Gradebook roster fails closed rather than returning a truncated page above 200 enrollments", async () => {
  const rows = Array.from({ length: 201 }, (_, index) => ({ resourceId: "enrollment-" + index }));
  const { service, calls } = harness({ rows });
  await assert.rejects(service.listEnrollments("offering-1"), ConflictException);
  assert.equal(calls.outbox.length, 0);
});

test("Gradebook roster does not disclose enrollment data for an inactive or foreign offering", async () => {
  const { service, calls } = harness({ rows: [{ resourceId: "enroll-1" }], offering: false });
  await assert.rejects(service.listEnrollments("offering-1"), NotFoundException);
  assert.equal(calls.rosterQueries.length, 0);
  assert.equal(calls.outbox.length, 0);
});
