import { Document } from "mongodb";

export type StudentProfileStatus = "PENDING" | "ACTIVE" | "SUSPENDED" | "WITHDRAWN";
export interface StudentProfileDocument extends Document {
  _id: string;
  tenantId: string;
  studentId: string;
  legalGivenName: string;
  legalFamilyName: string;
  preferredName: string | null;
  email: string | null;
  phone: string | null;
  dateOfBirth: string | null;
  status: StudentProfileStatus;
  version: number;
  createdBy: string;
  updatedBy: string;
  createdAt: Date;
  updatedAt: Date;
  lastRequestId: string;
  lastRequestFingerprint: string;
}
export interface SaveStudentProfileInput {
  legalGivenName: string;
  legalFamilyName: string;
  preferredName?: string | null;
  email?: string | null;
  phone?: string | null;
  dateOfBirth?: string | null;
  expectedVersion?: number;
  requestId: string;
}
export interface StudentIdentityLink extends Document {
  tenantId: string;
  subjectId: string;
  studentResourceId: string;
  status: "ACTIVE" | "REVOKED";
}
export interface StudentMembership extends Document {
  tenantId: string;
  subjectId: string;
  status: string;
}
