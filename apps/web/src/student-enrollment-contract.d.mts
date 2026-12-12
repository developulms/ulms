import type { CourseOffering } from "./course-offering-contract.mjs";
export interface StudentEnrollment {
  resourceId: string; displayName: string; parentResourceType: "course_offering";
  parentResourceId: string; status: "active" | "archived"; createdAt: string; updatedAt: string;
}
export function isStudentOfferingList(value: unknown): value is { items: CourseOffering[]; limit: number };
export function isMyEnrollmentList(value: unknown): value is { items: StudentEnrollment[]; limit: 100 };
