import { TenantOwnedDocument } from "../tenancy/tenant-mongo-collection";
export type DigitalResourceAccessLevel = "open" | "institutional" | "roles";
export interface LibraryDigitalResource extends TenantOwnedDocument {
  _id: string; catalogRecordId: string; title: string; description: string; resourceUrl: string;
  accessLevel: DigitalResourceAccessLevel; allowedRoles: string[]; licenceName: string;
  licenceExpiresAt: Date | null; status: "active" | "suspended" | "archived";
  createdBy: string; updatedBy: string; createdAt: Date; updatedAt: Date;
}
export interface CreateLibraryDigitalResourceInput {
  catalogRecordId: string; title: string; description: string; resourceUrl: string;
  accessLevel: DigitalResourceAccessLevel; allowedRoles?: string[]; licenceName: string;
  licenceExpiresAt?: string;
}
export interface UpdateLibraryDigitalResourceStatusInput {
  status: "active" | "suspended" | "archived";
  expectedUpdatedAt: string;
}
