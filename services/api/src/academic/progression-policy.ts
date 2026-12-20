export type AcademicStanding = "good_standing" | "probation" | "review_required";

export interface AcademicProgressionPolicy {
  minimumCumulativeGpa: number;
  minimumCompletionRate: number;
  maximumIncompleteCourses: number;
  consecutiveProbationTermsBeforeReview: number;
}

export interface AcademicProgressionSnapshot {
  tenantId: string;
  studentId: string;
  termId: string;
  cumulativeGpa: number;
  attemptedCredits: number;
  earnedCredits: number;
  incompleteCourses: number;
  consecutiveProbationTerms: number;
}

export interface AcademicProgressionDecision {
  standing: AcademicStanding;
  completionRate: number;
  reasons: string[];
  requiresHumanReview: boolean;
}

const identifier = (value: unknown, field: string): string => {
  if (typeof value !== "string" || value.trim().length === 0 || value.length > 128) {
    throw new Error(`Invalid ${field}`);
  }
  return value.trim();
};

const finiteRange = (value: unknown, field: string, min: number, max: number): number => {
  if (typeof value !== "number" || !Number.isFinite(value) || value < min || value > max) {
    throw new Error(`Invalid ${field}`);
  }
  return value;
};

export function validateAcademicProgressionPolicy(input: AcademicProgressionPolicy): AcademicProgressionPolicy {
  if (!input || typeof input !== "object") throw new Error("A progression policy is required");
  const policy = {
    minimumCumulativeGpa: finiteRange(input.minimumCumulativeGpa, "minimumCumulativeGpa", 0, 4),
    minimumCompletionRate: finiteRange(input.minimumCompletionRate, "minimumCompletionRate", 0, 1),
    maximumIncompleteCourses: finiteRange(input.maximumIncompleteCourses, "maximumIncompleteCourses", 0, 100),
    consecutiveProbationTermsBeforeReview: finiteRange(input.consecutiveProbationTermsBeforeReview, "consecutiveProbationTermsBeforeReview", 1, 20)
  };
  if (!Number.isInteger(policy.maximumIncompleteCourses) || !Number.isInteger(policy.consecutiveProbationTermsBeforeReview)) {
    throw new Error("Course and term thresholds must be whole numbers");
  }
  return Object.freeze(policy);
}

/**
 * Evaluates published institutional thresholds against an already-authorized,
 * tenant-bound academic snapshot. This is advisory: it never changes enrolment,
 * registration, graduation eligibility, or a student's account status.
 */
export function evaluateAcademicProgression(
  snapshot: AcademicProgressionSnapshot,
  configuredPolicy: AcademicProgressionPolicy
): AcademicProgressionDecision {
  const tenantId = identifier(snapshot?.tenantId, "tenantId");
  const studentId = identifier(snapshot?.studentId, "studentId");
  identifier(snapshot?.termId, "termId");
  const policy = validateAcademicProgressionPolicy(configuredPolicy);
  const cumulativeGpa = finiteRange(snapshot.cumulativeGpa, "cumulativeGpa", 0, 4);
  const attemptedCredits = finiteRange(snapshot.attemptedCredits, "attemptedCredits", 0, 10000);
  const earnedCredits = finiteRange(snapshot.earnedCredits, "earnedCredits", 0, 10000);
  const incompleteCourses = finiteRange(snapshot.incompleteCourses, "incompleteCourses", 0, 1000);
  const consecutiveProbationTerms = finiteRange(snapshot.consecutiveProbationTerms, "consecutiveProbationTerms", 0, 100);
  if (earnedCredits > attemptedCredits) throw new Error("earnedCredits cannot exceed attemptedCredits");
  if (![incompleteCourses, consecutiveProbationTerms].every(Number.isInteger)) {
    throw new Error("Course and term counts must be whole numbers");
  }
  // The explicit tenant identifier is validated here so callers cannot omit it;
  // persistence and authorization adapters must still derive it from trusted context.
  void tenantId;
  void studentId;

  const completionRate = attemptedCredits === 0 ? 1 : earnedCredits / attemptedCredits;
  const reasons: string[] = [];
  if (cumulativeGpa < policy.minimumCumulativeGpa) reasons.push("below_minimum_cumulative_gpa");
  if (completionRate < policy.minimumCompletionRate) reasons.push("below_minimum_completion_rate");
  if (incompleteCourses > policy.maximumIncompleteCourses) reasons.push("too_many_incomplete_courses");
  const probation = reasons.length > 0;
  const requiresHumanReview = probation &&
    consecutiveProbationTerms + 1 >= policy.consecutiveProbationTermsBeforeReview;
  return Object.freeze({
    standing: requiresHumanReview ? "review_required" : probation ? "probation" : "good_standing",
    completionRate,
    reasons: Object.freeze(reasons) as unknown as string[],
    requiresHumanReview
  });
}
