const test = require("node:test");
const assert = require("node:assert/strict");
const { BadRequestException } = require("@nestjs/common");
const { validateCreateLearningActivity } = require("../dist/learning/learning-activity.validation");

test("accepts scheduled reading acknowledgement and assignment-backed task activities", () => {
  assert.doesNotThrow(() => validateCreateLearningActivity({
    courseOfferingId: "offering-1", activityType: "reading", title: "Read chapter one",
    instructions: "Review the introduction.", completionMode: "acknowledge",
    opensAt: "2026-12-20T10:00:00.000Z", closesAt: "2026-12-27T10:00:00.000Z"
  }));
  assert.doesNotThrow(() => validateCreateLearningActivity({
    courseOfferingId: "offering-1", activityType: "task", title: "Submit report",
    instructions: "Complete the linked assignment.", assignmentId: "assignment-1", completionMode: "submission"
  }));
});

test("rejects malformed dates, task completion mismatches and untrusted fields", () => {
  assert.throws(() => validateCreateLearningActivity({
    courseOfferingId: "offering-1", activityType: "reading", title: "Read", instructions: "Text",
    completionMode: "acknowledge", opensAt: "tomorrow"
  }), BadRequestException);
  assert.throws(() => validateCreateLearningActivity({
    courseOfferingId: "offering-1", activityType: "reading", title: "Read", instructions: "Text",
    completionMode: "submission", assignmentId: "assignment-1"
  }), BadRequestException);
  assert.throws(() => validateCreateLearningActivity({
    courseOfferingId: "offering-1", activityType: "task", title: "Task", instructions: "Text",
    completionMode: "acknowledge"
  }), BadRequestException);
  assert.throws(() => validateCreateLearningActivity({
    courseOfferingId: "offering-1", activityType: "reading", title: "Read", instructions: "Text",
    completionMode: "none", tenantId: "other"
  }), BadRequestException);
  assert.throws(() => validateCreateLearningActivity({
    courseOfferingId: "offering-1", activityType: "reading", title: "Read", instructions: "Text",
    completionMode: "none", opensAt: "2026-12-27T10:00:00.000Z", closesAt: "2026-12-20T10:00:00.000Z"
  }), BadRequestException);
});
