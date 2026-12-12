import { TenantOwnedDocument } from "../tenancy/tenant-mongo-collection";

export const GRADE_ASSESSMENT_STATUSES = ["draft", "open", "submitted", "approved", "rejected", "published"] as const;
export type GradeAssessmentStatus = (typeof GRADE_ASSESSMENT_STATUSES)[number];

export interface GradeAssessmentDocument extends TenantOwnedDocument {
  _id: string;
  courseOfferingId: string;
  name: string;
  description?: string;
  maxScore: number;
  weightPercentage: number;
  dueAt?: Date;
  status: GradeAssessmentStatus;
  createdBy: string;
  updatedBy: string;
  createdAt: Date;
  updatedAt: Date;
  submittedBy?: string;
  submittedAt?: Date;
  moderatedBy?: string;
  moderatedAt?: Date;
  moderationNote?: string;
  publishedBy?: string;
  publishedAt?: Date;
  scoreWriteGuardRevision?: number;
}

export interface CreateGradeAssessmentInput {
  name: unknown;
  description?: unknown;
  maxScore: unknown;
  weightPercentage: unknown;
  dueAt?: unknown;
}

/** Tenant-owned active offering reference supplied by the academic course-offering domain. */
export interface AcademicCourseOfferingReference extends TenantOwnedDocument {
  _id: string;
  status: "draft" | "active" | "closed" | "completed" | "cancelled";
  code?: string;
  title?: string;
  gradebookGuardRevision?: number;
}

export interface GradeAssessmentEntryDocument extends TenantOwnedDocument {
  _id: string;
  courseOfferingId: string;
  assessmentId: string;
  enrollmentId: string;
  score: number;
  status: "draft";
  revision: number;
  createdBy: string;
  updatedBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface SaveDraftGradeScoreInput {
  score: unknown;
  expectedRevision: unknown;
}


export interface GradeAssessmentModerationRecord extends TenantOwnedDocument {
  _id: string;
  courseOfferingId: string;
  assessmentId: string;
  decision: "approved" | "returned" | "reopened";
  fromStatus: "submitted" | "rejected";
  toStatus: "approved" | "rejected" | "open";
  actorSubjectId: string;
  submittedBy: string;
  note?: string;
  createdAt: Date;
}

export interface ModerateGradeAssessmentInput {
  decision: unknown;
  note?: unknown;
  expectedUpdatedAt: unknown;
}

export interface ReopenGradeAssessmentInput {
  reason: unknown;
  expectedUpdatedAt: unknown;
}


export type GradebookGradingSchemeStatus = "draft" | "active" | "retired";
export interface GradebookGradingBand {
  minimumBasisPoints: number;
  maximumBasisPoints: number;
  grade: string;
  gradePoint: number;
}
export interface GradebookGradingSchemeDocument extends TenantOwnedDocument {
  _id: string;
  code: string;
  name: string;
  version: number;
  status: GradebookGradingSchemeStatus;
  bands: GradebookGradingBand[];
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
  activatedBy?: string;
  activatedAt?: Date;
  effectiveFrom?: Date;
  retiredBy?: string;
  retiredAt?: Date;
  retirementReason?: string;
}
export interface CreateGradebookGradingSchemeInput {
  code: unknown;
  name: unknown;
  bands: unknown;
}
export interface ActivateGradebookGradingSchemeInput {
  effectiveFrom: unknown;
}
export interface RetireGradebookGradingSchemeInput {
  reason: unknown;
  expectedUpdatedAt: unknown;
}
