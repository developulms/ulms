export type StudentAccountLinkStatus = "ACTIVE" | "INVALID" | "UNLINKED" | "STUDENT_RECORD_MISSING";
export type OfferingStudentAccountLink = {
  enrollmentId: string;
  studentResourceId: string | null;
  subjectId: string | null;
  status: StudentAccountLinkStatus;
  linkedAt?: string;
};
export function isOfferingStudentAccountLinkList(value: unknown, offeringId: string): value is {
  courseOfferingId: string;
  items: OfferingStudentAccountLink[];
  limit: 200;
};
export function isStudentIdentityLinkMutation(
  value: unknown,
  studentResourceId: string,
  subjectId: string,
  status: "ACTIVE" | "REVOKED"
): boolean;
