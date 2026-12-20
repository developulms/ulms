import { TenantOwnedDocument } from "../tenancy/tenant-mongo-collection";

export interface LearningAssignmentGradebookScheme extends TenantOwnedDocument {
  _id: string;
  assignmentId: string;
  courseOfferingId: string;
  maximumPoints: number;
  passPercentage: number;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface LearningAssignmentGradeEntry extends TenantOwnedDocument {
  _id: string;
  assignmentId: string;
  submissionId: string;
  courseOfferingId: string;
  studentResourceId: string;
  score: number;
  maximumPoints: number;
  percentage: number;
  outcome: "pass" | "not_pass";
  feedback: string;
  gradedBy: string;
  gradedAt: Date;
  createdAt: Date;
}

export interface CreateLearningGradebookSchemeInput {
  maximumPoints: number;
  passPercentage: number;
}

export interface GradeLearningSubmissionInput {
  score: number;
  feedback: string;
  expectedUpdatedAt: string;
}
