import { TenantOwnedDocument } from "../tenancy/tenant-mongo-collection";

export type AudienceMatchMode = "any" | "all";

export interface TenantNoticeAudience extends TenantOwnedDocument {
  _id: string;
  noticeId: string;
  matchMode: AudienceMatchMode;
  roleCodes: string[];
  cohortIds: string[];
  userIds: string[];
  createdBy: string;
  updatedBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface SetNoticeAudienceInput {
  matchMode: AudienceMatchMode;
  roleCodes: string[];
  cohortIds: string[];
  userIds: string[];
  /** null creates the first policy; a canonical timestamp replaces an existing policy. */
  expectedUpdatedAt: string | null;
}
