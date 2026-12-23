import { Document } from "mongodb";
export interface TenantStaffProfile extends Document {
  _id: string; tenantId: string; staffId: string; displayName: string; preferredName: string | null;
  workEmail: string | null; workPhone: string | null; jobTitle: string | null; version: number;
  lastRequestId: string; lastCommandHash: string; createdBy: string; updatedBy: string; createdAt: Date; updatedAt: Date;
}
