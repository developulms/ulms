export type GradeAssessmentDraftInput = {
  name: string;
  description?: string;
  maxScore: string | number;
  weight: string | number;
  dueAt?: string;
};
export type GradeAssessmentPayload = {
  name: string;
  description?: string;
  maxScore: number;
  weightPercentage: number;
  dueAt?: string;
};
export function buildGradeAssessmentPayload(input: GradeAssessmentDraftInput, remainingWeight?: number): GradeAssessmentPayload;
