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
  academicTermId?: string;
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

export interface GradeAssessmentScoreHistoryDocument extends TenantOwnedDocument {
  _id: string;
  courseOfferingId: string;
  assessmentId: string;
  enrollmentId: string;
  scoreEntryId: string;
  revision: number;
  previousScore: number | null;
  score: number;
  actorSubjectId: string;
  occurredAt: Date;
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


export interface GradeBand {
  grade: string;
  minimumPercentage: number;
  gradePoint: number;
}

export type GradeSchemeStatus = "draft" | "active" | "retired";

export interface GradeSchemeDocument extends TenantOwnedDocument {
  _id: string;
  courseOfferingId: string;
  version: number;
  name: string;
  bands: GradeBand[];
  status: GradeSchemeStatus;
  createdBy: string;
  updatedBy: string;
  createdAt: Date;
  updatedAt: Date;
  activatedBy?: string;
  activatedAt?: Date;
  retiredBy?: string;
  retiredAt?: Date;
}

export interface CreateGradeSchemeInput {
  name: unknown;
  bands: unknown;
}


export interface AcademicResultSnapshotDocument extends TenantOwnedDocument {
  _id: string;
  snapshotId: string;
  courseOfferingId: string;
  assessmentIds: string[];
  assessmentCount: number;
  gradingScheme: null | {
    gradingSchemeId: string;
    version: number;
    name: string;
    bands: GradeBand[];
  };
  items: Array<{
    enrollmentId: string;
    weightedPercentage: number;
    grade?: string;
    gradePoint?: number;
  }>;
  createdBy: string;
  createdAt: Date;
  sourceHash: string;
}

export type CourseResultReleaseDecision = "RELEASE" | "SUPERSEDE" | "REVOKE";

export interface CourseResultReleaseEventPayload {
  tenantId: string;
  schemaVersion: 1;
  releaseEventId: string;
  courseOfferingId: string;
  snapshotId: string;
  sourceHash: string;
  eventType: CourseResultReleaseDecision;
  previousReleaseEventId?: string;
  idempotencyKey: string;
  actorSubjectId: string;
  reason: string;
  occurredAt: Date;
}

export interface CourseResultReleaseEvent extends TenantOwnedDocument, CourseResultReleaseEventPayload {
  integrityHash: string;
}

export interface CourseResultReleaseEventResponse {
  releaseEventId: string;
  courseOfferingId: string;
  snapshotId: string;
  sourceHash: string;
  eventType: CourseResultReleaseDecision;
  previousReleaseEventId?: string;
  idempotencyKey: string;
  actorSubjectId: string;
  reason: string;
  occurredAt: Date;
  integrityHash: string;
}

export interface CourseResultReleaseState extends TenantOwnedDocument {
  courseOfferingId: string;
  status: "RELEASED" | "REVOKED";
  latestEventId: string;
  snapshotId: string;
  sourceHash: string;
  version: number;
  updatedAt: Date;
}

export interface StudentIdentityLinkDocument extends TenantOwnedDocument {
  subjectId: string;
  studentResourceId: string;
  status: "ACTIVE" | "REVOKED";
  linkedAt: Date;
  linkedBy: string;
  revokedAt?: Date;
  revokedBy?: string;
  revocationReason?: string;
}

export interface TenantMembershipDocument extends TenantOwnedDocument {
  subjectId: string;
  status: "active" | "suspended" | "revoked";
  roles: string[];
  permissions: string[];
}
