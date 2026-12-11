const test = require("node:test");
const assert = require("node:assert/strict");
const { TenantContextService } = require("../dist/tenancy/tenant-context.service");
const { AuthorizationService } = require("../dist/authorization/authorization.service");
const { GradebookService } = require("../dist/academic/gradebook.service");

function setup() {
  const context = new TenantContextService();
  const rows = [];
  const offerings = ["university-a", "university-b"].map(tenantId => ({ _id: "course-101", tenantId, status: "active" }));
  const events = [];
  const session = { id: "gradebook-session" };
  const collection = {
    find(filter = {}, activeSession) {
      let limit = Infinity;
      let sorted = false;
      const cursor = {
        sort() { sorted = true; return cursor; },
        limit(value) { limit = value; return cursor; },
        toArray: async () => rows.filter(row =>
          row.tenantId === context.tenantId &&
          Object.entries(filter).every(([key, value]) => row[key] === value)
        ).slice(0, limit)
      };
      return cursor;
    },
    findOne: async (filter) => rows.find(row =>
      row.tenantId === context.tenantId &&
      Object.entries(filter).every(([key, value]) => row[key] === value)
    ) ?? null,
    insertOne: async (document, activeSession) => {
      assert.equal(activeSession, session);
      rows.push({ ...document, tenantId: context.tenantId });
      return { acknowledged: true };
    },
    updateOne: async (filter, update, activeSession) => {
      assert.equal(activeSession, session);
      const row = rows.find(item =>
        item.tenantId === context.tenantId &&
        Object.entries(filter).every(([key, value]) => item[key] instanceof Date && value instanceof Date
          ? item[key].getTime() === value.getTime()
          : item[key] === value)
      );
      if (!row) return { matchedCount: 0, modifiedCount: 0 };
      Object.assign(row, update.$set);
      return { matchedCount: 1, modifiedCount: 1 };
    }
  };
  const offeringCollection = {
    findOne: async (filter) => offerings.find(row =>
      row.tenantId === context.tenantId &&
      Object.entries(filter).every(([key, value]) => row[key] === value)
    ) ?? null,
    updateOne: async (filter, update, activeSession) => {
      assert.equal(activeSession, session);
      const offering = offerings.find(row =>
        row.tenantId === context.tenantId &&
        Object.entries(filter).every(([key, value]) => row[key] === value)
      );
      if (!offering) return { matchedCount: 0, modifiedCount: 0 };
      offering.gradebookGuardRevision = (offering.gradebookGuardRevision ?? 0) + update.$inc.gradebookGuardRevision;
      return { matchedCount: 1, modifiedCount: 1 };
    }
  };
  const collections = { forCollection: (name) => {
    if (name === "academic_grade_assessments") return collection;
    if (name === "academic_course_offerings") return offeringCollection;
    throw new Error("Unexpected collection: " + name);
  } };
  const mongo = { withTransaction: async (operation) => operation(session) };
  const outbox = { append: async (event, activeSession) => {
    assert.equal(activeSession, session);
    events.push(event);
    return "event-1";
  } };
  const authorization = new AuthorizationService(context);
  const service = new GradebookService(mongo, context, authorization, outbox, collections);
  const permissions = [
    "academic.gradebook.read",
    "academic.gradebook.assessment.create",
    "academic.gradebook.assessment.open"
  ];
  const run = (callback, tenantId = "university-a") => context.run({
    tenantId,
    subjectId: "lecturer-1",
    principal: { subjectId: "lecturer-1", tenantIds: [tenantId], permissions }
  }, callback);
  return { service, run, rows, events };
}

test("gradebook assessment creation is tenant scoped and emits its outbox event transactionally", async () => {
  const { service, run, rows, events } = setup();
  const assessment = await run(() => service.createAssessment("course-101", {
    name: "Midterm",
    maxScore: 100,
    weightPercentage: 40
  }));
  assert.equal(assessment.tenantId, "university-a");
  assert.equal(assessment.status, "draft");
  assert.equal(rows.length, 1);
  assert.equal(events.length, 1);
  assert.equal(events[0].eventType, "academic.gradebook.assessment.created");
  assert.equal(events[0].aggregateId, assessment._id);
});

test("gradebook refuses an assessment weight budget above 100 percent", async () => {
  const { service, run, rows } = setup();
  await run(() => service.createAssessment("course-101", { name: "Coursework", maxScore: 100, weightPercentage: 60 }));
  await assert.rejects(
    run(() => service.createAssessment("course-101", { name: "Exam", maxScore: 100, weightPercentage: 50 })),
    /cannot exceed 100 percent/
  );
  assert.equal(rows.length, 1);
});

test("gradebook only opens assessments when the course offering weight totals 100 percent", async () => {
  const { service, run, events } = setup();
  const coursework = await run(() => service.createAssessment("course-101", { name: "Coursework", maxScore: 100, weightPercentage: 40 }));
  await assert.rejects(run(() => service.openAssessment("course-101", coursework._id)), /must total exactly 100 percent/);
  const exam = await run(() => service.createAssessment("course-101", { name: "Exam", maxScore: 100, weightPercentage: 60 }));
  const opened = await run(() => service.openAssessment("course-101", coursework._id));
  assert.deepEqual(opened, { assessmentId: coursework._id, status: "open" });
  assert.equal(events.at(-1).eventType, "academic.gradebook.assessment.opened");
  assert.equal(exam.status, "draft");
  await assert.rejects(
    run(() => service.createAssessment("course-101", { name: "Late addition", maxScore: 100, weightPercentage: 0 })),
    /locked after an assessment has been opened/
  );
});

test("gradebook assessment reads are isolated by tenant context", async () => {
  const { service, run } = setup();
  const assessment = await run(() => service.createAssessment("course-101", { name: "Exam", maxScore: 100, weightPercentage: 100 }));
  const own = await run(() => service.listAssessments("course-101"), "university-a");
  const other = await run(() => service.listAssessments("course-101"), "university-b");
  assert.equal(own.items.length, 1);
  assert.equal(other.items.length, 0);
  assert.equal(own.items[0]._id, assessment._id);
});

test("gradebook rejects identifiers that do not resolve to an active course offering in the tenant", async () => {
  const { service, run } = setup();
  await assert.rejects(
    run(() => service.createAssessment("missing-course", { name: "Exam", maxScore: 100, weightPercentage: 100 }), "university-c"),
    /active course offering/
  );
});

test("gradebook due dates reject impossible calendar values and require explicit ISO timezone", async () => {
  const { service, run, rows } = setup();
  for (const dueAt of [
    "2026-02-31T12:00:00.000Z",
    "2026-02-29T12:00:00.000Z",
    "2026-12-01T24:00:00.000Z",
    "2026-12-01T12:60:00.000Z",
    "2026-12-01T12:00:00",
    "2026-12-01T12:00:00+14:30"
  ]) {
    await assert.rejects(run(() => service.createAssessment("course-101", {
      name: "Exam", maxScore: 100, weightPercentage: 10, dueAt
    })), /Assessment dueAt/);
  }
  assert.equal(rows.length, 0);
});

test("gradebook due dates accept valid leap-day ISO timestamps", async () => {
  const { service, run } = setup();
  const assessment = await run(() => service.createAssessment("course-101", {
    name: "Exam", maxScore: 100, weightPercentage: 10, dueAt: "2028-02-29T12:00:00.000Z"
  }));
  assert.equal(assessment.dueAt.toISOString(), "2028-02-29T12:00:00.000Z");
});
