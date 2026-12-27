export type GradeScoreHistoryEntry = {
  _id: string;
  courseOfferingId: string;
  assessmentId: string;
  enrollmentId: string;
  scoreEntryId: string;
  revision: number;
  previousScore: number | null;
  score: number;
  actorSubjectId: string;
  occurredAt: string;
};
export function isGradeScoreHistoryList(
  value: unknown, offeringId: string, assessmentId: string, enrollmentId: string
): value is { items: GradeScoreHistoryEntry[]; limit: 100 };
