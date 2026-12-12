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

export type StudentIdentityProjectionEntry = {
  enrollmentId: string;
  student: null | { displayName: string; studentNumber?: string };
};
export function isStudentIdentityProjection(
  value: unknown,
  expectedEnrollmentIds: string[]
): value is { items: StudentIdentityProjectionEntry[]; limit: 200 };
