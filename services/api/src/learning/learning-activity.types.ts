import { TenantOwnedDocument } from "../tenancy/tenant-mongo-collection";

export type LearningActivityType = "reading" | "resource" | "video" | "task";
export type LearningActivityStatus = "draft" | "published" | "archived";
export type LearningCompletionMode = "acknowledge" | "submission" | "none";
export interface LearningActivityDocument extends TenantOwnedDocument {
  _id: string; courseOfferingId: string; activityType: LearningActivityType; title: string; instructions: string;
  contentId?: string; assignmentId?: string; completionMode: LearningCompletionMode;
  opensAt?: Date; closesAt?: Date; status: LearningActivityStatus;
  createdBy: string; updatedBy: string; createdAt: Date; updatedAt: Date;
}
export interface LearningActivityCompletionDocument extends TenantOwnedDocument {
  _id: string; activityId: string; courseOfferingId: string; studentResourceId: string;
  completedAt: Date; completedBy: string;
}
export interface CreateLearningActivityInput {
  courseOfferingId: string; activityType: LearningActivityType; title: string; instructions: string;
  contentId?: string; assignmentId?: string; completionMode: LearningCompletionMode;
  opensAt?: string; closesAt?: string;
}
