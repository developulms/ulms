import { TenantOwnedDocument } from "../tenancy/tenant-mongo-collection";

export interface LearningAssignmentDocument extends TenantOwnedDocument {
  _id: string; courseOfferingId: string; title: string; instructions: string;
  dueAt?: Date; status: "draft" | "published" | "closed";
  createdBy: string; createdAt: Date; updatedAt: Date;
}
export interface LearningSubmissionDocument extends TenantOwnedDocument {
  _id: string; assignmentId: string; courseOfferingId: string; studentResourceId: string;
  studentSubjectId: string; responseText: string; status: "submitted" | "reviewed" | "returned";
  attempt: number; feedback?: string; reviewedBy?: string; reviewedAt?: Date;
  createdAt: Date; updatedAt: Date;
}
export interface CreateLearningAssignmentInput {
  courseOfferingId: string; title: string; instructions: string; dueAt?: string;
}
export interface SubmitLearningAssignmentInput { responseText: string; }
export interface ReviewLearningSubmissionInput { feedback: string; decision: "reviewed" | "returned"; expectedUpdatedAt: string; }

export interface LearningCourseSpace {
  courseOfferingId: string;
  courseId: string;
  courseCode: string;
  courseTitle: string;
  courseDescription: string | null;
  courseCredits: number;
  courseStatus: "draft" | "active" | "archived";
  offeringCode: string;
  offeringTitle: string;
  academicTermId: string;
  organizationId: string;
  offeringStatus: "active" | "closed" | "completed";
}
