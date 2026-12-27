import { types as utilTypes } from "node:util";
export type AcademicStanding = "good_standing" | "probation" | "review_required";
export interface AcademicProgressionPolicy {
  readonly minimumCumulativeGpa: number;
  readonly minimumCompletionRate: number;
  readonly maximumIncompleteCourses: number;
  readonly consecutiveProbationTermsBeforeReview: number;
}
export interface AcademicProgressionSnapshot {
  readonly tenantId: string; readonly studentId: string; readonly termId: string;
  readonly cumulativeGpa: number; readonly attemptedCredits: number; readonly earnedCredits: number;
  readonly incompleteCourses: number; readonly consecutiveProbationTerms: number;
}
export interface AcademicProgressionDecision {
  readonly standing: AcademicStanding; readonly completionRate: number;
  readonly reasons: readonly string[]; readonly requiresHumanReview: boolean;
}
const POLICY_FIELDS = ["minimumCumulativeGpa","minimumCompletionRate","maximumIncompleteCourses","consecutiveProbationTermsBeforeReview"] as const;
const SNAPSHOT_FIELDS = ["tenantId","studentId","termId","cumulativeGpa","attemptedCredits","earnedCredits","incompleteCourses","consecutiveProbationTerms"] as const;
function snapshotRecord(value: unknown, fields: readonly string[]): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value) || utilTypes.isProxy(value)) throw new TypeError("Academic progression input must be a plain data record.");
  try {
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) throw new TypeError("Academic progression input must be a plain data record.");
    const keys = Reflect.ownKeys(value);
    if (keys.length !== fields.length) throw new TypeError("Academic progression input has missing or unsupported fields.");
    const allowed = new Set(fields), result = Object.create(null) as Record<string, unknown>;
    for (const key of keys) {
      if (typeof key !== "string" || !allowed.has(key)) throw new TypeError("Academic progression input has unsupported fields.");
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor || !descriptor.enumerable || !Object.prototype.hasOwnProperty.call(descriptor, "value")) throw new TypeError("Academic progression input must contain enumerable data properties only.");
      result[key] = descriptor.value;
    }
    return result;
  } catch (error) {
    if (error instanceof TypeError) throw error;
    throw new TypeError("Academic progression input could not be safely inspected.");
  }
}
function identifier(value: unknown, field: string): string {
  if (typeof value !== "string" || value.trim().length === 0 || value.length > 128 || /[\u0000-\u001f\u007f]/.test(value)) throw new TypeError("Invalid " + field + ".");
  return value.trim();
}
function finiteRange(value: unknown, field: string, min: number, max: number): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value < min || value > max) throw new TypeError("Invalid " + field + ".");
  return value;
}
export function validateAcademicProgressionPolicy(input: AcademicProgressionPolicy): AcademicProgressionPolicy {
  const record = snapshotRecord(input, POLICY_FIELDS);
  const policy = {
    minimumCumulativeGpa: finiteRange(record.minimumCumulativeGpa, "minimumCumulativeGpa", 0, 4),
    minimumCompletionRate: finiteRange(record.minimumCompletionRate, "minimumCompletionRate", 0, 1),
    maximumIncompleteCourses: finiteRange(record.maximumIncompleteCourses, "maximumIncompleteCourses", 0, 100),
    consecutiveProbationTermsBeforeReview: finiteRange(record.consecutiveProbationTermsBeforeReview, "consecutiveProbationTermsBeforeReview", 1, 20)
  };
  if (!Number.isInteger(policy.maximumIncompleteCourses) || !Number.isInteger(policy.consecutiveProbationTermsBeforeReview)) throw new TypeError("Course and term thresholds must be whole numbers.");
  return Object.freeze(policy);
}
/** Advisory evaluator for an already-authorized tenant-bound snapshot; never applies sanctions. */
export function evaluateAcademicProgression(snapshot: AcademicProgressionSnapshot, configuredPolicy: AcademicProgressionPolicy): AcademicProgressionDecision {
  const value = snapshotRecord(snapshot, SNAPSHOT_FIELDS);
  identifier(value.tenantId, "tenantId"); identifier(value.studentId, "studentId"); identifier(value.termId, "termId");
  const policy = validateAcademicProgressionPolicy(configuredPolicy);
  const cumulativeGpa = finiteRange(value.cumulativeGpa, "cumulativeGpa", 0, 4);
  const attemptedCredits = finiteRange(value.attemptedCredits, "attemptedCredits", 0, 10000);
  const earnedCredits = finiteRange(value.earnedCredits, "earnedCredits", 0, 10000);
  const incompleteCourses = finiteRange(value.incompleteCourses, "incompleteCourses", 0, 1000);
  const consecutiveProbationTerms = finiteRange(value.consecutiveProbationTerms, "consecutiveProbationTerms", 0, 100);
  if (earnedCredits > attemptedCredits) throw new TypeError("earnedCredits cannot exceed attemptedCredits.");
  if (!Number.isInteger(incompleteCourses) || !Number.isInteger(consecutiveProbationTerms)) throw new TypeError("Course and term counts must be whole numbers.");
  const completionRate = attemptedCredits === 0 ? 1 : earnedCredits / attemptedCredits;
  const reasons: string[] = [];
  if (cumulativeGpa < policy.minimumCumulativeGpa) reasons.push("below_minimum_cumulative_gpa");
  if (completionRate < policy.minimumCompletionRate) reasons.push("below_minimum_completion_rate");
  if (incompleteCourses > policy.maximumIncompleteCourses) reasons.push("too_many_incomplete_courses");
  const probation = reasons.length > 0;
  const requiresHumanReview = probation && consecutiveProbationTerms + 1 >= policy.consecutiveProbationTermsBeforeReview;
  return Object.freeze({ standing: requiresHumanReview ? "review_required" : probation ? "probation" : "good_standing", completionRate, reasons: Object.freeze(reasons), requiresHumanReview });
}
