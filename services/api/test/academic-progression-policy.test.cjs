const test = require("node:test");
const assert = require("node:assert/strict");
const {
  evaluateAcademicProgression,
  validateAcademicProgressionPolicy
} = require("../dist/academic/progression-policy");

const policy = {
  minimumCumulativeGpa: 2,
  minimumCompletionRate: 0.67,
  maximumIncompleteCourses: 1,
  consecutiveProbationTermsBeforeReview: 2
};
const snapshot = (overrides = {}) => ({
  tenantId: "tenant-a",
  studentId: "student-1",
  termId: "term-2026",
  cumulativeGpa: 3.2,
  attemptedCredits: 30,
  earnedCredits: 27,
  incompleteCourses: 0,
  consecutiveProbationTerms: 0,
  ...overrides
});

test("validates institutional progression thresholds and freezes normalized policy", () => {
  const normalized = validateAcademicProgressionPolicy(policy);
  assert.equal(normalized.minimumCompletionRate, 0.67);
  assert.ok(Object.isFrozen(normalized));
});

test("rejects malformed, out-of-range and fractional count thresholds", () => {
  assert.throws(() => validateAcademicProgressionPolicy({ ...policy, minimumCumulativeGpa: 4.1 }));
  assert.throws(() => validateAcademicProgressionPolicy({ ...policy, minimumCompletionRate: -0.1 }));
  assert.throws(() => validateAcademicProgressionPolicy({ ...policy, maximumIncompleteCourses: 1.5 }));
  assert.throws(() => validateAcademicProgressionPolicy({ ...policy, consecutiveProbationTermsBeforeReview: 0 }));
});

test("returns good standing when every published threshold is met", () => {
  const result = evaluateAcademicProgression(snapshot(), policy);
  assert.equal(result.standing, "good_standing");
  assert.deepEqual(result.reasons, []);
  assert.equal(result.requiresHumanReview, false);
  assert.equal(result.completionRate, 0.9);
});

test("identifies each independent progression exception without automatic sanctions", () => {
  const result = evaluateAcademicProgression(snapshot({
    cumulativeGpa: 1.8,
    earnedCredits: 15,
    incompleteCourses: 2
  }), policy);
  assert.equal(result.standing, "probation");
  assert.deepEqual(result.reasons, [
    "below_minimum_cumulative_gpa",
    "below_minimum_completion_rate",
    "too_many_incomplete_courses"
  ]);
  assert.equal(result.requiresHumanReview, false);
});

test("escalates repeated probation to human review, never automatic suspension", () => {
  const result = evaluateAcademicProgression(snapshot({
    cumulativeGpa: 1.5,
    consecutiveProbationTerms: 1
  }), policy);
  assert.equal(result.standing, "review_required");
  assert.equal(result.requiresHumanReview, true);
});

test("handles zero attempted credits deterministically", () => {
  const result = evaluateAcademicProgression(snapshot({
    attemptedCredits: 0,
    earnedCredits: 0
  }), policy);
  assert.equal(result.completionRate, 1);
  assert.equal(result.standing, "good_standing");
});

test("fails closed for missing tenant scope, impossible credits and invalid snapshots", () => {
  assert.throws(() => evaluateAcademicProgression(snapshot({ tenantId: " " }), policy));
  assert.throws(() => evaluateAcademicProgression(snapshot({ earnedCredits: 31 }), policy));
  assert.throws(() => evaluateAcademicProgression(snapshot({ cumulativeGpa: Number.NaN }), policy));
  assert.throws(() => evaluateAcademicProgression(snapshot({ incompleteCourses: 1.2 }), policy));
});

test("does not mutate the caller's snapshot or policy", () => {
  const input = snapshot();
  const configured = { ...policy };
  evaluateAcademicProgression(input, configured);
  assert.equal(input.cumulativeGpa, 3.2);
  assert.equal(configured.minimumCumulativeGpa, 2);
});
