export interface AcademicProgressionPolicy {
  readonly version: string;
  readonly gpaScaleMaximum: number;
  readonly minimumGpa: number;
  readonly minimumEarnedCredits: number;
  readonly maximumOutstandingCredits: number;
  readonly minimumCompletedTerms: number;
}
export interface AcademicProgressionSnapshot {
  readonly cumulativeGpa: number;
  readonly earnedCredits: number;
  readonly outstandingCredits: number;
  readonly completedTerms: number;
  readonly pendingGradeCount: number;
  readonly activeAppeal: boolean;
  readonly transferCreditPending: boolean;
}
export type ProgressionFailureCode =
  | "MINIMUM_GPA_NOT_MET"
  | "MINIMUM_EARNED_CREDITS_NOT_MET"
  | "OUTSTANDING_CREDITS_EXCEEDED"
  | "MINIMUM_COMPLETED_TERMS_NOT_MET";
export type ProgressionReviewReason =
  | "PENDING_GRADES"
  | "ACTIVE_APPEAL"
  | "TRANSFER_CREDIT_PENDING";
export type ProgressionDecision =
  | { readonly outcome: "eligible" }
  | { readonly outcome: "not_eligible"; readonly failedCriteria: readonly ProgressionFailureCode[] }
  | { readonly outcome: "review_required"; readonly reasons: readonly ProgressionReviewReason[] };
function finiteNonNegative(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}
function wholeNonNegative(value: unknown): value is number {
  return finiteNonNegative(value) && Number.isSafeInteger(value);
}
/**
 * Evaluates configurable academic progression criteria against a supplied,
 * already-authorized academic snapshot. This is advisory policy evaluation:
 * it does not change enrolment, publish standing, resolve appeals or override
 * institutional/registrar review. The caller must enforce tenant and record scope.
 */
export function evaluateAcademicProgression(
  policy: AcademicProgressionPolicy,
  snapshot: AcademicProgressionSnapshot
): ProgressionDecision | { readonly outcome: "invalid_input" } {
  if (
    !policy || typeof policy.version !== "string" || policy.version.trim().length === 0 ||
    !finiteNonNegative(policy.gpaScaleMaximum) || policy.gpaScaleMaximum === 0 ||
    !finiteNonNegative(policy.minimumGpa) || policy.minimumGpa > policy.gpaScaleMaximum ||
    !finiteNonNegative(policy.minimumEarnedCredits) ||
    !finiteNonNegative(policy.maximumOutstandingCredits) ||
    !wholeNonNegative(policy.minimumCompletedTerms) ||
    !snapshot || !finiteNonNegative(snapshot.cumulativeGpa) ||
    snapshot.cumulativeGpa > policy.gpaScaleMaximum ||
    !finiteNonNegative(snapshot.earnedCredits) ||
    !finiteNonNegative(snapshot.outstandingCredits) ||
    !wholeNonNegative(snapshot.completedTerms) ||
    !wholeNonNegative(snapshot.pendingGradeCount) ||
    typeof snapshot.activeAppeal !== "boolean" ||
    typeof snapshot.transferCreditPending !== "boolean"
  ) return { outcome: "invalid_input" };

  const reviewReasons: ProgressionReviewReason[] = [];
  if (snapshot.pendingGradeCount > 0) reviewReasons.push("PENDING_GRADES");
  if (snapshot.activeAppeal) reviewReasons.push("ACTIVE_APPEAL");
  if (snapshot.transferCreditPending) reviewReasons.push("TRANSFER_CREDIT_PENDING");
  if (reviewReasons.length > 0) return { outcome: "review_required", reasons: reviewReasons };

  const failedCriteria: ProgressionFailureCode[] = [];
  if (snapshot.cumulativeGpa < policy.minimumGpa) failedCriteria.push("MINIMUM_GPA_NOT_MET");
  if (snapshot.earnedCredits < policy.minimumEarnedCredits) failedCriteria.push("MINIMUM_EARNED_CREDITS_NOT_MET");
  if (snapshot.outstandingCredits > policy.maximumOutstandingCredits) failedCriteria.push("OUTSTANDING_CREDITS_EXCEEDED");
  if (snapshot.completedTerms < policy.minimumCompletedTerms) failedCriteria.push("MINIMUM_COMPLETED_TERMS_NOT_MET");
  return failedCriteria.length
    ? { outcome: "not_eligible", failedCriteria }
    : { outcome: "eligible" };
}
