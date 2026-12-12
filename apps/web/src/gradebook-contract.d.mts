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
