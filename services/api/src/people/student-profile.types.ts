import { Document } from "mongodb";
export type StudentProfileStatus = "PENDING" | "ACTIVE" | "SUSPENDED" | "WITHDRAWN";
export interface TenantStudentProfile extends Document {
  _id: string; tenantId: string; studentId: string; status: StudentProfileStatus;
  legalGivenName: string; legalFamilyName: string; preferredName: string | null;
  email: string | null; phone: string | null; dateOfBirth: string | null;
  version: number; lastRequestId: string; lastCommandHash: string;
  createdBy: string; updatedBy: string; createdAt: Date; updatedAt: Date;
}
export interface StudentProfileCommand {
  studentId: string; legalGivenName: string; legalFamilyName: string;
  preferredName?: string | null; email?: string | null; phone?: string | null;
  dateOfBirth?: string | null; requestId: string; expectedVersion?: number;
}
