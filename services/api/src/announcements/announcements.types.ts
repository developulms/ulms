import { Document } from "mongodb";

export type AnnouncementStatus = "DRAFT" | "SCHEDULED" | "PUBLISHED" | "WITHDRAWN";
export type AnnouncementVisibility = "INTERNAL" | "PUBLIC";
export type AnnouncementAudienceKind = "TENANT" | "ROLE" | "COHORT" | "USER" | "DEPARTMENT" | "CAMPUS";
export interface AnnouncementAudienceScope {
  kind: AnnouncementAudienceKind;
  tenantId: string;
  targetId?: string;
}
export interface TenantAnnouncement extends Document {
  _id: string;
  tenantId: string;
  title: string;
  body: string;
  visibility: AnnouncementVisibility;
  audience: AnnouncementAudienceScope[];
  status: AnnouncementStatus;
  version: number;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
  publishAt: Date | null;
  publishedAt: Date | null;
  withdrawnAt: Date | null;
}
export interface CreateAnnouncementInput {
  title: string;
  body: string;
  visibility?: AnnouncementVisibility;
  audience: AnnouncementAudienceScope[];
  publishAt?: string | null;
}
