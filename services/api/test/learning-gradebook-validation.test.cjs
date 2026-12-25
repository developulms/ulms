const test = require("node:test");
const assert = require("node:assert/strict");
const { BadRequestException } = require("@nestjs/common");
const {
  validateCreateLearningGradebookScheme,
  validateGradeLearningSubmission
} = require("../dist/learning/learning-gradebook.validation");

test("accepts bounded points and percentage rules", () => {
  assert.doesNotThrow(() => validateCreateLearningGradebookScheme({ maximumPoints: 100, passPercentage: 50 }));
});

test("rejects unsupported, non-finite and out-of-range scheme values", () => {
  assert.throws(() => validateCreateLearningGradebookScheme({ maximumPoints: 0, passPercentage: 50 }), BadRequestException);
  assert.throws(() => validateCreateLearningGradebookScheme({ maximumPoints: 100, passPercentage: 101 }), BadRequestException);
  assert.throws(() => validateCreateLearningGradebookScheme({ maximumPoints: 100, passPercentage: 50, tenantId: "other" }), BadRequestException);
  assert.throws(() => validateCreateLearningGradebookScheme({ maximumPoints: NaN, passPercentage: 50 }), BadRequestException);
});

test("requires score, feedback and canonical optimistic concurrency", () => {
  assert.doesNotThrow(() => validateGradeLearningSubmission({
    score: 75.5, feedback: "Good work.", expectedUpdatedAt: "2026-12-20T10:00:00.000Z"
  }));
  assert.throws(() => validateGradeLearningSubmission({
    score: 100001, feedback: "Good work.", expectedUpdatedAt: "2026-12-20T10:00:00.000Z"
  }), BadRequestException);
  assert.throws(() => validateGradeLearningSubmission({
    score: 10, feedback: " ", expectedUpdatedAt: "2026-12-20T10:00:00.000Z"
  }), BadRequestException);
  assert.throws(() => validateGradeLearningSubmission({
    score: 10, feedback: "Good work.", expectedUpdatedAt: "yesterday"
  }), BadRequestException);
});
