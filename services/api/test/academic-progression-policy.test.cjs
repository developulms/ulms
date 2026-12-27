const test = require("node:test");
const assert = require("node:assert/strict");
const { evaluateAcademicProgression } = require("../dist/academic/academic-progression-policy");
const policy = { version: "2026.1", gpaScaleMaximum: 4, minimumGpa: 2, minimumEarnedCredits: 60,
  maximumOutstandingCredits: 12, minimumCompletedTerms: 2 };
const snapshot = (overrides = {}) => ({ cumulativeGpa: 3, earnedCredits: 75, outstandingCredits: 6,
  completedTerms: 3, pendingGradeCount: 0, activeAppeal: false, transferCreditPending: false, ...overrides });
test("returns eligible when every configured criterion is met", () => {
  assert.deepEqual(evaluateAcademicProgression(policy, snapshot()), { outcome: "eligible" });
});
test("reports each unmet criterion without collapsing the reasons", () => {
  assert.deepEqual(evaluateAcademicProgression(policy, snapshot({ cumulativeGpa: 1.5, earnedCredits: 45,
    outstandingCredits: 18, completedTerms: 1 })), { outcome: "not_eligible", failedCriteria: [
      "MINIMUM_GPA_NOT_MET", "MINIMUM_EARNED_CREDITS_NOT_MET",
      "OUTSTANDING_CREDITS_EXCEEDED", "MINIMUM_COMPLETED_TERMS_NOT_MET"
    ] });
});
test("requires human review while grades are pending", () => {
  assert.deepEqual(evaluateAcademicProgression(policy, snapshot({ pendingGradeCount: 1 })),
    { outcome: "review_required", reasons: ["PENDING_GRADES"] });
});
test("requires human review for an active appeal", () => {
  assert.deepEqual(evaluateAcademicProgression(policy, snapshot({ activeAppeal: true })),
    { outcome: "review_required", reasons: ["ACTIVE_APPEAL"] });
});
test("requires human review while transfer credit is unresolved", () => {
  assert.deepEqual(evaluateAcademicProgression(policy, snapshot({ transferCreditPending: true })),
    { outcome: "review_required", reasons: ["TRANSFER_CREDIT_PENDING"] });
});
test("returns all applicable review reasons together", () => {
  assert.deepEqual(evaluateAcademicProgression(policy, snapshot({ pendingGradeCount: 2, activeAppeal: true,
    transferCreditPending: true })), { outcome: "review_required",
    reasons: ["PENDING_GRADES", "ACTIVE_APPEAL", "TRANSFER_CREDIT_PENDING"] });
});
test("fails closed for an invalid GPA scale or threshold", () => {
  assert.deepEqual(evaluateAcademicProgression({ ...policy, minimumGpa: 5 }, snapshot()), { outcome: "invalid_input" });
  assert.deepEqual(evaluateAcademicProgression({ ...policy, gpaScaleMaximum: 0 }, snapshot()), { outcome: "invalid_input" });
});
test("fails closed for invalid or out-of-range academic snapshot values", () => {
  for (const candidate of [snapshot({ cumulativeGpa: 5 }), snapshot({ earnedCredits: -1 }),
    snapshot({ outstandingCredits: Number.NaN }), snapshot({ completedTerms: 1.5 }),
    snapshot({ pendingGradeCount: -1 }), snapshot({ activeAppeal: "false" })]) {
    assert.deepEqual(evaluateAcademicProgression(policy, candidate), { outcome: "invalid_input" });
  }
});
test("treats threshold equality as meeting the configured criterion", () => {
  assert.deepEqual(evaluateAcademicProgression(policy, snapshot({ cumulativeGpa: 2,
    earnedCredits: 60, outstandingCredits: 12, completedTerms: 2 })), { outcome: "eligible" });
});
test("does not allow review-pending evidence to produce an eligible outcome", () => {
  assert.deepEqual(evaluateAcademicProgression(policy, snapshot({ pendingGradeCount: 1, cumulativeGpa: 4 })),
    { outcome: "review_required", reasons: ["PENDING_GRADES"] });
});

test("fails closed for missing policy or academic snapshot", () => {
  assert.deepEqual(evaluateAcademicProgression(null, snapshot()), { outcome: "invalid_input" });
  assert.deepEqual(evaluateAcademicProgression(policy, null), { outcome: "invalid_input" });
  assert.deepEqual(evaluateAcademicProgression(policy, undefined), { outcome: "invalid_input" });
});

test("rejects malformed policy versions and invalid whole-term thresholds", () => {
  for (const candidate of [
    { ...policy, version: "   " },
    { ...policy, minimumEarnedCredits: -1 },
    { ...policy, maximumOutstandingCredits: Number.POSITIVE_INFINITY },
    { ...policy, minimumCompletedTerms: 1.5 }
  ]) {
    assert.deepEqual(evaluateAcademicProgression(candidate, snapshot()), { outcome: "invalid_input" });
  }
});

test("rejects Proxy-backed policy and snapshots before reflection traps execute", () => {
  let invoked = false;
  const hostilePolicy = new Proxy(policy, {
    getPrototypeOf() { invoked = true; throw new Error("policy trap"); },
    ownKeys() { invoked = true; throw new Error("policy trap"); }
  });
  const hostileSnapshot = new Proxy(snapshot(), {
    getPrototypeOf() { invoked = true; throw new Error("snapshot trap"); },
    ownKeys() { invoked = true; throw new Error("snapshot trap"); }
  });
  assert.deepEqual(evaluateAcademicProgression(hostilePolicy, snapshot()), { outcome: "invalid_input" });
  assert.deepEqual(evaluateAcademicProgression(policy, hostileSnapshot), { outcome: "invalid_input" });
  assert.equal(invoked, false);
});

test("rejects accessors, hidden fields, symbol keys and unsupported prototypes", () => {
  let invoked = false;
  const accessor = snapshot();
  Object.defineProperty(accessor, "cumulativeGpa", {
    enumerable: true, get() { invoked = true; return 4; }
  });
  assert.deepEqual(evaluateAcademicProgression(policy, accessor), { outcome: "invalid_input" });
  const hidden = snapshot();
  Object.defineProperty(hidden, "internal", { enumerable: false, value: true });
  assert.deepEqual(evaluateAcademicProgression(policy, hidden), { outcome: "invalid_input" });
  const symbolic = snapshot();
  symbolic[Symbol("unexpected")] = true;
  assert.deepEqual(evaluateAcademicProgression(policy, symbolic), { outcome: "invalid_input" });
  assert.deepEqual(evaluateAcademicProgression(Object.assign(Object.create({ inherited: true }), policy), snapshot()),
    { outcome: "invalid_input" });
  assert.equal(invoked, false);
});

test("returns immutable decision records and reason arrays", () => {
  const review = evaluateAcademicProgression(policy, snapshot({ activeAppeal: true }));
  assert.equal(Object.isFrozen(review), true);
  if (review.outcome === "review_required") assert.equal(Object.isFrozen(review.reasons), true);
  const failed = evaluateAcademicProgression(policy, snapshot({ cumulativeGpa: 1 }));
  assert.equal(Object.isFrozen(failed), true);
  if (failed.outcome === "not_eligible") assert.equal(Object.isFrozen(failed.failedCriteria), true);
});
