import { TenantOwnedDocument } from "../tenancy/tenant-mongo-collection";

export type AudienceSegmentStatus = "active" | "archived";

export interface AudienceSegment extends TenantOwnedDocument {
  _id: string;
  name: string;
  description: string;
  roles: string[];
  status: AudienceSegmentStatus;
  createdBy: string;
  updatedBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateAudienceSegmentInput {
  name: string;
  description?: string;
  roles: string[];
}
