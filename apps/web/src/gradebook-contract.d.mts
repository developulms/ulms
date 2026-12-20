export type Assessment = {
  _id: string;
  courseOfferingId: string;
  name: string;
  description?: string;
  maxScore: number;
  weightPercentage: number;
  dueAt?: string;
  status: "draft" | "open" | "submitted" | "approved" | "rejected" | "published";
  createdAt: string;
  updatedAt: string;
};
export function isAssessmentList(value: unknown, offeringId: string): value is { items: Assessment[]; limit: number };

export type CourseOfferingOption = {
  courseOfferingId: string;
  code?: string;
  title?: string;
};
export function isCourseOfferingList(value: unknown): value is { items: CourseOfferingOption[]; limit: number };

export type EnrollmentRosterEntry = { enrollmentId: string };
export function isEnrollmentRoster(value: unknown): value is { items: EnrollmentRosterEntry[]; limit: 200 };

export type EnrollmentIdentityEntry = {
  enrollmentId: string;
  student: { studentResourceId: string; displayName: string } | null;
};
export function isEnrollmentIdentityProjection(value: unknown): value is { items: EnrollmentIdentityEntry[]; limit: 200 };

export type GradebookScoreEntry = {
  enrollmentId: string;
  score: number | null;
  revision: number;
  status: "empty" | "draft";
  updatedAt?: string;
};
export function isAssessmentEntryList(value: unknown, offeringId: string, assessmentId: string): value is {
  courseOfferingId: string; assessmentId: string; maxScore: number; items: GradebookScoreEntry[]; limit: 200
};
export function isSavedScoreEntry(
  value: unknown, offeringId: string, assessmentId: string, enrollmentId: string, maxScore: number
): value is {
  entryId: string; courseOfferingId: string; assessmentId: string; enrollmentId: string;
  score: number; status: "draft"; revision: number; updatedAt: string
};


export type GradebookModerationHistoryEntry = {
  _id: string;
  courseOfferingId: string;
  assessmentId: string;
  decision: "approved" | "returned" | "reopened";
  fromStatus: "submitted" | "rejected";
  toStatus: "approved" | "rejected" | "open";
  actorSubjectId: string;
  submittedBy: string;
  note?: string;
  createdAt: string;
};
export function isModerationHistoryList(value: unknown, offeringId: string, assessmentId: string): value is {
  items: GradebookModerationHistoryEntry[];
  limit: 100;
};
export function isAssessmentOpenResult(value: unknown, assessmentId: string): boolean;

export function isAssessmentMutationResult(value: unknown, offeringId: string, expected: Record<string, unknown>): value is Assessment;

export type GradebookScoreHistoryEntry = {
  _id: string; courseOfferingId: string; assessmentId: string; enrollmentId: string;
  scoreEntryId: string; revision: number; previousScore: number | null; score: number;
  actorSubjectId: string; occurredAt: string;
};
export function isGradebookScoreHistoryList(value: unknown, offeringId: string, assessmentId: string, enrollmentId: string): value is {
  items: GradebookScoreHistoryEntry[]; limit: 100;
};

export type GradebookScoreHistoryEntry = {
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
export function isScoreHistoryList(value: unknown, offeringId: string, assessmentId: string, enrollmentId: string): value is {
  items: GradebookScoreHistoryEntry[];
  limit: 100;
};
