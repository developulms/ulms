const test = require("node:test");
const assert = require("node:assert/strict");
const { ConflictException, ForbiddenException } = require("@nestjs/common");
const { TenantContextService } = require("../dist/tenancy/tenant-context.service");
const { AuthorizationService } = require("../dist/authorization/authorization.service");
const { LearningGradebookService } = require("../dist/learning/learning-gradebook.service");

const permissions = ["learning.gradebook.read", "learning.gradebook.manage", "learning.gradebook.grade"];

function setup(grants = permissions, owner = "instructor-1") {
  const context = new TenantContextService();
  const now = new Date("2026-12-20T10:00:00.000Z");
  const assignment = {
    _id: "assignment-1", tenantId: "university-a", courseOfferingId: "offering-1",
    title: "Research report", status: "published", createdBy: owner, createdAt: now, updatedAt: now
  };
  const submission = {
    _id: "submission-1", tenantId: "university-a", assignmentId: "assignment-1",
    courseOfferingId: "offering-1", studentResourceId: "student-1",
    studentSubjectId: "student-subject-1", responseText: "Submission content",
    status: "submitted", attempt: 1, createdAt: now, updatedAt: now
  };
  const assignments = new Map([[assignment._id, assignment]]);
  const submissions = new Map([[submission._id, submission]]);
  const schemes = new Map();
  const grades = new Map();
  const calls = { schemeInserts: [], gradeInserts: [], events: [] };
  const session = { id: "learning-gradebook-transaction" };
  const findRows = (map, filter) => [...map.values()].filter(item =>
    Object.entries(filter).every(([key, value]) => item[key] === value)
  );
  const collection = (map, insertLog) => ({
    findOne: async filter => [...map.values()].find(item =>
      Object.entries(filter).every(([key, value]) => item[key] === value)
    ) ?? null,
    find: filter => ({
      sort: () => ({ limit: n => ({ toArray: async () => findRows(map, filter).slice(0, n) }) }),
      limit: n => ({ toArray: async () => findRows(map, filter).slice(0, n) })
    }),
    insertOne: async (document, activeSession) => {
      map.set(document._id, document);
      insertLog.push({ document, session: activeSession });
      return { acknowledged: true };
    }
  });
  const collections = {
    forCollection: name => name === "learning_assignments" ? collection(assignments, []) :
      name === "learning_submissions" ? collection(submissions, []) :
      name === "learning_assignment_gradebook_schemes" ? collection(schemes, calls.schemeInserts) :
      collection(grades, calls.gradeInserts)
  };
  const mongo = { withTransaction: async operation => operation(session) };
  const outbox = { append: async (event, activeSession) => {
    calls.events.push({ event, session: activeSession });
    return "learning-gradebook-event";
  }};
  const service = new LearningGradebookService(mongo, context, new AuthorizationService(context), outbox, collections);
  const principal = { subjectId: "instructor-1", tenantIds: ["university-a"], permissions: grants };
  const run = operation => context.run({ tenantId: "university-a", subjectId: "instructor-1", principal }, operation);
  return { service, run, assignment, submission, schemes, grades, calls, session };
}

test("creates one immutable tenant assignment grading scheme and outbox event", async () => {
  const { service, run, schemes, calls, session } = setup();
  const result = await run(() => service.createScheme("assignment-1", { maximumPoints: 100, passPercentage: 50 }));
  assert.equal(result.maximumPoints, 100);
  assert.equal(result.passPercentage, 50);
  assert.equal(schemes.size, 1);
  assert.equal(calls.schemeInserts[0].session, session);
  assert.equal(calls.events[0].event.eventType, "learning.gradebook.scheme.created");
});

test("grades a final submission and computes pass outcome from the immutable scheme", async () => {
  const { service, run, calls, grades, submission } = setup();
  await run(() => service.createScheme("assignment-1", { maximumPoints: 80, passPercentage: 50 }));
  const result = await run(() => service.grade("assignment-1", "submission-1", {
    score: 60, feedback: "Well researched.", expectedUpdatedAt: submission.updatedAt.toISOString()
  }));
  assert.equal(result.percentage, 75);
  assert.equal(result.outcome, "pass");
  assert.equal(grades.size, 1);
  assert.equal(calls.events.at(-1).event.eventType, "learning.gradebook.submission.graded");
  await assert.rejects(run(() => service.grade("assignment-1", "submission-1", {
    score: 70, feedback: "Second attempt.", expectedUpdatedAt: submission.updatedAt.toISOString()
  })), ConflictException);
});

test("rejects missing scheme, excessive scores, stale submissions and non-owner access", async () => {
  const noScheme = setup();
  await assert.rejects(noScheme.run(() => noScheme.service.grade("assignment-1", "submission-1", {
    score: 10, feedback: "Feedback.", expectedUpdatedAt: noScheme.submission.updatedAt.toISOString()
  })), ConflictException);

  const tooHigh = setup();
  await tooHigh.run(() => tooHigh.service.createScheme("assignment-1", { maximumPoints: 10, passPercentage: 50 }));
  await assert.rejects(tooHigh.run(() => tooHigh.service.grade("assignment-1", "submission-1", {
    score: 11, feedback: "Feedback.", expectedUpdatedAt: tooHigh.submission.updatedAt.toISOString()
  })));

  const stale = setup();
  await stale.run(() => stale.service.createScheme("assignment-1", { maximumPoints: 10, passPercentage: 50 }));
  await assert.rejects(stale.run(() => stale.service.grade("assignment-1", "submission-1", {
    score: 5, feedback: "Feedback.", expectedUpdatedAt: "2026-12-19T10:00:00.000Z"
  })), ConflictException);

  const denied = setup(permissions, "different-instructor");
  await assert.rejects(denied.run(() => denied.service.createScheme("assignment-1", { maximumPoints: 10, passPercentage: 50 })), ForbiddenException);
});

test("returns bounded gradebook rows and aggregate summary", async () => {
  const { service, run, submission } = setup();
  await run(() => service.createScheme("assignment-1", { maximumPoints: 100, passPercentage: 50 }));
  await run(() => service.grade("assignment-1", "submission-1", {
    score: 80, feedback: "Good.", expectedUpdatedAt: submission.updatedAt.toISOString()
  }));
  const result = await run(() => service.get("assignment-1"));
  assert.equal(result.summary.submissions, 1);
  assert.equal(result.summary.graded, 1);
  assert.equal(result.summary.awaitingGrade, 0);
  assert.equal(result.summary.averagePercentage, 80);
  assert.equal(result.items[0].grade.outcome, "pass");
});
