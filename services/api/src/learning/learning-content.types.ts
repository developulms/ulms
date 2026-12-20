import { TenantOwnedDocument } from "../tenancy/tenant-mongo-collection";

export type LearningContentType = "document" | "link" | "video" | "file";
export type LearningContentStatus = "draft" | "published" | "archived";

export interface LearningContentDocument extends TenantOwnedDocument {
  _id: string; courseOfferingId: string; contentType: LearningContentType; title: string;
  status: LearningContentStatus; currentPublishedVersion: number | null;
  createdBy: string; updatedBy: string; createdAt: Date; updatedAt: Date;
}
export interface LearningContentVersionDocument extends TenantOwnedDocument {
  _id: string; contentId: string; version: number; body: string; resourceUrl?: string;
  status: "draft" | "published" | "superseded"; createdBy: string; createdAt: Date; updatedAt: Date; publishedAt: Date | null;
}
export interface CreateLearningContentInput {
  courseOfferingId: string; contentType: LearningContentType; title: string; body: string; resourceUrl?: string;
}
export interface UpdateLearningContentInput {
  title?: string; body?: string; resourceUrl?: string; expectedUpdatedAt: string;
}
