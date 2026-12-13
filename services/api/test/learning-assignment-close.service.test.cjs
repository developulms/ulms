const test = require("node:test");
const assert = require("node:assert/strict");
const { ConflictException, NotFoundException } = require("@nestjs/common");
const { LearningService } = require("../dist/learning/learning.service");

function harness({ status = "published", modifiedCount = 1, missing = false } = {}) {
  const calls = { filters: [], updates: [], events: [], authorization: [] };
  const createdAt = new Date("2026-12-01T00:00:00.000Z");
  const updatedAt = new Date("2026-12-10T00:00:00.000Z");
  const assignment = {
    _id: "assignment-1", tenantId: "tenant-1", courseOfferingId: "offering-1",
    title: "Research task", instructions: "Submit a response.", status,
    createdBy: "instructor-1", createdAt, updatedAt
  };
  const assignments = {
    findOne: async filter => {
      calls.filters.push(filter);
      return missing ? null : assignment;
    },
    updateOne: async (filter, update) => {
      calls.updates.push({ filter, update });
      if (modifiedCount === 1) Object.assign(assignment, update.$set);
      return { modifiedCount };
    }
  };
  const service = new LearningService(
    { withTransaction: async operation => operation({}) },
    { require: () => ({ tenantId: "tenant-1", subjectId: "instructor-1" }) },
    { assertCurrentAllowed: (...args) => calls.authorization.push(args) },
    { append: async (event, session) => { calls.events.push({ event, session }); return "event-1"; } },
    { forCollection: name => {
      if (name === "learning_assignments") return assignments;
      throw new Error("Unexpected collection: " + name);
    } }
  );
  return { service, calls, assignment };
}

test("closes a published assignment transactionally with compare-and-set and an outbox event", async () => {
  const { service, calls, assignment } = harness();
  const result = await service.closeAssignment("assignment-1");
  assert.equal(result.status, "closed");
  assert.equal(result._id, "assignment-1");
  assert.equal(calls.authorization.length, 1);
  assert.equal(calls.authorization[0][1], "learning.assignment.manage");
  assert.deepEqual(calls.updates[0].filter, {
    _id: "assignment-1", status: "published", updatedAt: new Date("2026-12-10T00:00:00.000Z")
  });
  assert.equal(calls.updates[0].update.$set.status, "closed");
  assert.ok(calls.updates[0].update.$set.updatedAt > assignment.createdAt);
  assert.equal(calls.events.length, 1);
  assert.equal(calls.events[0].event.eventType, "learning.assignment.closed");
  assert.equal(calls.events[0].event.aggregateId, "assignment-1");
});

test("refuses to close a draft or already closed assignment", async () => {
  for (const status of ["draft", "closed"]) {
    const { service, calls } = harness({ status });
    await assert.rejects(service.closeAssignment("assignment-1"), ConflictException);
    assert.equal(calls.updates.length, 0);
    assert.equal(calls.events.length, 0);
  }
});

test("does not claim closure when the assignment changes concurrently", async () => {
  const { service, calls } = harness({ modifiedCount: 0 });
  await assert.rejects(service.closeAssignment("assignment-1"), ConflictException);
  assert.equal(calls.events.length, 0);
});

test("returns not found without authorizing or mutating a missing assignment", async () => {
  const { service, calls } = harness({ missing: true });
  await assert.rejects(service.closeAssignment("missing-assignment"), NotFoundException);
  assert.equal(calls.authorization.length, 0);
  assert.equal(calls.updates.length, 0);
});
