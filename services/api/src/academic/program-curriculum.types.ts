import { TenantOwnedDocument } from "../tenancy/tenant-mongo-collection";

export type AcademicProgramStatus = "draft" | "active" | "archived";
export type AcademicCurriculumStatus = "draft" | "published" | "retired";
export type AcademicAwardLevel = "certificate" | "diploma" | "associate" | "bachelor" | "master" | "doctorate" | "other";
export type CurriculumRequirementType = "required" | "elective";

export interface AcademicProgramDocument extends TenantOwnedDocument {
  _id: string;
  code: string;
  name: string;
  departmentId: string;
  awardLevel: AcademicAwardLevel;
  durationTerms: number;
  status: AcademicProgramStatus;
  version: number;
  curriculumGuardRevision: number;
  createdBy: string;
  updatedBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface CurriculumRequirement {
  courseId: string;
  courseCode: string;
  courseTitle: string;
  credits: number;
  requirementType: CurriculumRequirementType;
  termSequence: number;
}

export interface AcademicCurriculumDocument extends TenantOwnedDocument {
  _id: string;
  programId: string;
  version: number;
  name: string;
  calendarId: string;
  termCode: string;
  effectiveTermId: string;
  requirements: CurriculumRequirement[];
  totalCredits: number;
  status: AcademicCurriculumStatus;
  createdBy: string;
  updatedBy: string;
  createdAt: Date;
  updatedAt: Date;
  publishedAt?: Date;
  publishedBy?: string;
  retiredAt?: Date;
  retiredBy?: string;
  retirementReason?: string;
}

export interface CreateAcademicProgramInput {
  code: string;
  name: string;
  departmentId: string;
  awardLevel: AcademicAwardLevel;
  durationTerms: number;
}

export interface UpdateAcademicProgramInput extends CreateAcademicProgramInput {
  expectedUpdatedAt: string;
}

export interface ProgramLifecycleInput {
  expectedUpdatedAt: string;
}

export interface ArchiveAcademicProgramInput extends ProgramLifecycleInput {
  reason: string;
}

export interface CurriculumRequirementInput {
  courseId: string;
  requirementType: CurriculumRequirementType;
  termSequence: number;
}

export interface CreateAcademicCurriculumInput {
  name: string;
  calendarId: string;
  termCode: string;
  requirements: CurriculumRequirementInput[];
}

export interface UpdateAcademicCurriculumInput extends CreateAcademicCurriculumInput {
  expectedUpdatedAt: string;
}

export interface CurriculumLifecycleInput {
  expectedUpdatedAt: string;
}

export interface RetireAcademicCurriculumInput extends CurriculumLifecycleInput {
  reason: string;
}
