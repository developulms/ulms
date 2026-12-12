export type AcademicProgramStatus = "draft" | "active" | "archived";
export type AcademicCurriculumStatus = "draft" | "published" | "retired";
export type AcademicAwardLevel = "certificate" | "diploma" | "associate" | "bachelor" | "master" | "doctorate" | "other";
export type CurriculumRequirement = {
  courseId: string; courseCode: string; courseTitle: string; credits: number;
  requirementType: "required" | "elective"; termSequence: number;
};
export type AcademicProgram = {
  _id: string; tenantId: string; code: string; name: string; departmentId: string;
  awardLevel: AcademicAwardLevel; durationTerms: number; status: AcademicProgramStatus;
  version: number; curriculumGuardRevision: number; createdBy: string; updatedBy: string; createdAt: string; updatedAt: string;
};
export type AcademicCurriculum = {
  _id: string; tenantId: string; programId: string; version: number; name: string;
  calendarId: string; termCode: string; effectiveTermId: string;
  requirements: CurriculumRequirement[]; totalCredits: number; status: AcademicCurriculumStatus;
  createdBy: string; updatedBy: string; createdAt: string; updatedAt: string;
  publishedAt?: string; publishedBy?: string; retiredAt?: string; retiredBy?: string; retirementReason?: string;
};
export function isAcademicProgram(value: unknown): value is AcademicProgram;
export function isAcademicProgramList(value: unknown): value is { items: AcademicProgram[]; limit: number };
export function isAcademicCurriculum(value: unknown, expectedProgramId: string): value is AcademicCurriculum;
export function isAcademicCurriculumList(value: unknown, expectedProgramId: string): value is { programId: string; items: AcademicCurriculum[]; limit: number };
