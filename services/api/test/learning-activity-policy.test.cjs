const test = require("node:test");
const assert = require("node:assert/strict");
const {
  createLearningActivityDraft,
  evaluateLearningActivityCompletion
} = require("../dist/learning/learning-activity-policy");

const createdAt = "2026-12-21T09:00:00.000Z";
const start = new Date("2026-12-21T10:00:00.000Z");
const end = new Date("2026-12-21T12:00:00.000Z");
const now = new Date("2026-12-21T11:00:00.000Z");
function draft(overrides = {}) {
  return {
    activityId: "activity-1", courseOfferingId: "offering-1", authorSubjectId: "instructor-1",
    activityType: "reading", title: "  Read chapter one  ", instructions: "  Review the assigned chapter.  ",
    completionMode: "self_attested", availableFrom: "2026-12-21T10:00:00.000Z",
    availableUntil: "2026-12-21T12:00:00.000Z", createdAt, ...overrides
  };
}
function completion(overrides = {}) {
  return {
    activityStatus: "published", completionMode: "self_attested", currentState: "not_started",
    requestedState: "completed", actorRole: "student", activeEnrollment: true,
    instructorAssigned: false, hasManagePermission: false, now,
    availableFrom: start, availableUntil: end, ...overrides
  };
}

test("creates a frozen, normalized draft without inventing persistence or publication", () => {
  const result = createLearningActivityDraft(draft());
  assert.equal(result.title, "Read chapter one");
  assert.equal(result.instructions, "Review the assigned chapter.");
  assert.equal(result.status, "draft");
  assert.equal(result.schemaVersion, 1);
  assert.ok(Object.isFrozen(result));
});

test("rejects unsupported fields, malformed IDs, markup and invalid activity types", () => {
  for (const value of [
    draft({ tenantId: "tenant-a" }), draft({ activityId: "../activity" }),
    draft({ activityType: "quiz" }), draft({ title: "<b>Unsafe</b>" }),
    draft({ instructions: "<script>alert(1)</script>" }), draft({ title: " " }),
    draft({ createdAt: "not-a-date" })
  ]) assert.throws(() => createLearningActivityDraft(value), TypeError);
});

test("requires a valid, increasing availability window", () => {
  assert.throws(() => createLearningActivityDraft(draft({ availableFrom: "bad" })), /Availability start/);
  assert.throws(() => createLearningActivityDraft(draft({
    availableFrom: "2026-12-21T12:00:00.000Z", availableUntil: "2026-12-21T11:00:00.000Z"
  })), /Availability end/);
  assert.doesNotThrow(() => createLearningActivityDraft(draft({ availableFrom: undefined, availableUntil: undefined })));
});

test("allows an enrolled learner to start and complete an available self-attested activity", () => {
  assert.deepEqual(evaluateLearningActivityCompletion(completion({ requestedState: "in_progress" })),
    { allowed: true, action: "start", state: "in_progress" });
  assert.deepEqual(evaluateLearningActivityCompletion(completion()),
    { allowed: true, action: "complete", state: "completed" });
});

test("fails closed for drafts, archived activities, future availability and closed windows", () => {
  assert.equal(evaluateLearningActivityCompletion(completion({ activityStatus: "draft" })).code, "ACTIVITY_NOT_PUBLISHED");
  assert.equal(evaluateLearningActivityCompletion(completion({ activityStatus: "archived" })).code, "ACTIVITY_NOT_PUBLISHED");
  assert.equal(evaluateLearningActivityCompletion(completion({ now: new Date(start.getTime() - 1) })).code, "ACTIVITY_NOT_YET_AVAILABLE");
  assert.equal(evaluateLearningActivityCompletion(completion({ now: new Date(end.getTime() + 1) })).code, "ACTIVITY_CLOSED");
});

test("requires active enrolment and blocks student completion when instructor marking is configured", () => {
  assert.equal(evaluateLearningActivityCompletion(completion({ activeEnrollment: false })).code, "ACTIVE_ENROLLMENT_REQUIRED");
  assert.equal(evaluateLearningActivityCompletion(completion({ completionMode: "instructor_marked" })).code, "INSTRUCTOR_COMPLETION_REQUIRED");
});

test("requires assigned staff scope and an explicit management permission for staff completion", () => {
  assert.equal(evaluateLearningActivityCompletion(completion({
    actorRole: "instructor", instructorAssigned: false, hasManagePermission: true
  })).code, "COURSE_STAFF_SCOPE_REQUIRED");
  assert.equal(evaluateLearningActivityCompletion(completion({
    actorRole: "instructor", instructorAssigned: true, hasManagePermission: false
  })).code, "ACTIVITY_MANAGE_PERMISSION_REQUIRED");
  assert.deepEqual(evaluateLearningActivityCompletion(completion({
    actorRole: "instructor", instructorAssigned: true, hasManagePermission: true,
    completionMode: "instructor_marked"
  })), { allowed: true, action: "complete", state: "completed" });
});

test("makes completion terminal and treats repeated completion as an idempotent no-op", () => {
  assert.deepEqual(evaluateLearningActivityCompletion(completion({ currentState: "completed" })),
    { allowed: true, action: "unchanged", state: "completed" });
  assert.equal(evaluateLearningActivityCompletion(completion({
    currentState: "completed", requestedState: "in_progress"
  })).code, "COMPLETION_IS_TERMINAL");
});

test("rejects invalid completion transitions and malformed time inputs", () => {
  assert.equal(evaluateLearningActivityCompletion(completion({
    currentState: "in_progress", requestedState: "in_progress"
  })).code, "INVALID_COMPLETION_TRANSITION");
  assert.equal(evaluateLearningActivityCompletion(completion({ now: "not-a-date" })).code, "INVALID_INPUT");
  assert.equal(evaluateLearningActivityCompletion(completion({
    availableFrom: end, availableUntil: start
  })).code, "INVALID_INPUT");
});
