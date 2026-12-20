import { TenantOwnedDocument } from "../tenancy/tenant-mongo-collection";

export type LearningDiscussionThreadStatus = "open" | "locked" | "archived";
export type LearningDiscussionPostStatus = "visible" | "hidden";

export interface LearningDiscussionThread extends TenantOwnedDocument {
  _id: string;
  courseOfferingId: string;
  title: string;
  status: LearningDiscussionThreadStatus;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
  lastPostAt: Date;
}

export interface LearningDiscussionPost extends TenantOwnedDocument {
  _id: string;
  threadId: string;
  courseOfferingId: string;
  authorSubjectId: string;
  body: string;
  status: LearningDiscussionPostStatus;
  moderationReason?: string;
  moderatedBy?: string;
  moderatedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateLearningDiscussionThreadInput {
  courseOfferingId: string;
  title: string;
}

export interface CreateLearningDiscussionPostInput {
  body: string;
}

export interface ModerateLearningDiscussionPostInput {
  status: LearningDiscussionPostStatus;
  reason: string;
  expectedUpdatedAt: string;
}

export interface UpdateLearningDiscussionThreadInput {
  status: "locked" | "archived";
  expectedUpdatedAt: string;
}
