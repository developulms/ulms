const test = require("node:test");
const assert = require("node:assert/strict");
const { ConflictException } = require("@nestjs/common");
const { GradebookService } = require("../dist/academic/gradebook.service");

function harness({ enrollments = [], students = [], offering = true } = {}) {
  const calls = { permissions: [], queries: [], outbox: [] };
  const offeringCollection = {
    findOne: async () => offering ? { _id: "offering-1", tenantId: "tenant-1", status: "active" } : null,
    updateOne: async () => ({ modifiedCount: 1 })
  };
  const resourceCollection = {
    find: (filter, session) => {
      calls.queries.push({ filter, session });
      const values = filter.resourceType === "enrollment" ? enrollments : students.filter(row =>
        row.resourceType === "student" && row.status === "active" && filter.resourceId.$in.includes(row.resourceId)
      );
      return {
        sort() { return this; },
        limit(value) { calls.lastLimit = value; return this; },
        async toArray() { return values; }
      };
    }
  };
  const service = new GradebookService(
    { withTransaction: async callback => callback({ id: "session-identity" }) },
    { require: () => ({ tenantId: "tenant-1", subjectId: "identity-reviewer" }) },
    { assertCurrentAllowed: (resource, action, policy) => calls.permissions.push({ resource, action, policy }) },
    { append: async (event, session) => { calls.outbox.push({ event, session }); return "event-identity"; } },
    { forCollection: name => name === "academic_course_offerings" ? offeringCollection : resourceCollection }
  );
  return { service, calls };
}

test("student identity projection requires its separate permission and returns only approved linked fields", async () => {
  const { service, calls } = harness({
    enrollments: [
      { resourceId: "enrollment-1", studentResourceId: "student-1" },
      { resourceId: "enrollment-2", studentResourceId: "student-2" },
      { resourceId: "enrollment-3", studentResourceId: "student-3" }
    ],
    students: [
      { resourceId: "student-1", resourceType: "student", status: "active", displayName: "Ada Learner", studentNumber: "ST-001", email: "private@example.test" },
      // Wrong-type and archived rows are never admitted by the active student query.
      { resourceId: "student-2", resourceType: "staff", status: "active", displayName: "Not a student" }
    ]
  });
  const result = await service.listEnrollmentStudentIdentities("offering-1");
  assert.deepEqual(result, {
    items: [
      { enrollmentId: "enrollment-1", student: { displayName: "Ada Learner", studentNumber: "ST-001" } },
      { enrollmentId: "enrollment-2", student: null },
      { enrollmentId: "enrollment-3", student: null }
    ],
    limit: 200
  });
  assert.equal(calls.permissions.every(item => item.action === "academic.gradebook.student-identity.read"), true);
  assert.deepEqual(calls.queries[1].filter, {
    resourceType: "student", status: "active", resourceId: { $in: ["student-1", "student-2", "student-3"] }
  });
  assert.equal(calls.queries.every(item => item.session.id === "session-identity"), true);
  assert.equal(JSON.stringify(result).includes("private@example.test"), false);
  assert.equal(calls.outbox[0].event.eventType, "academic.gradebook.student_identity.read");
  assert.equal(calls.outbox[0].event.payload.identifiedStudentCount, 1);
  assert.equal(calls.outbox[0].event.payload.actorSubjectId, "identity-reviewer");
});

test("student identity projection returns null for missing or malformed explicit links", async () => {
  const { service } = harness({
    enrollments: [
      { resourceId: "enrollment-1" },
      { resourceId: "enrollment-2", studentResourceId: "not a valid id" }
    ]
  });
  const result = await service.listEnrollmentStudentIdentities("offering-1");
  assert.deepEqual(result.items, [
    { enrollmentId: "enrollment-1", student: null },
    { enrollmentId: "enrollment-2", student: null }
  ]);
});

test("student identity projection fails closed above the 200-enrollment bound", async () => {
  const enrollments = Array.from({ length: 201 }, (_, index) => ({ resourceId: "enrollment-" + index }));
  const { service, calls } = harness({ enrollments });
  await assert.rejects(service.listEnrollmentStudentIdentities("offering-1"), ConflictException);
  assert.equal(calls.outbox.length, 0);
  assert.equal(calls.queries.length, 1);
});
