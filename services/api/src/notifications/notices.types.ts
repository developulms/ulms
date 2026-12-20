import { TenantOwnedDocument } from "../tenancy/tenant-mongo-collection";

export type NoticeStatus = "draft" | "scheduled" | "published" | "withdrawn";

export interface TenantNotice extends TenantOwnedDocument {
  _id: string;
  title: string;
  body: string;
  status: NoticeStatus;
  scheduledAt: Date | null;
  publishedAt: Date | null;
  withdrawnAt: Date | null;
  createdBy: string;
  updatedBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateNoticeInput {
  title: string;
  body: string;
}

export interface UpdateNoticeInput {
  title: string;
  body: string;
  expectedUpdatedAt: string;
}

export interface ScheduleNoticeInput {
  scheduledAt: string;
  expectedUpdatedAt: string;
}

export interface NoticeConcurrencyInput {
  expectedUpdatedAt: string;
}
