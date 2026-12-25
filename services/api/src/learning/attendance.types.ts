import { TenantOwnedDocument } from "../tenancy/tenant-mongo-collection";
import type { AttendanceSessionState, AttendanceStatus } from "./attendance-policy";

export interface AttendanceSessionDocument extends TenantOwnedDocument {
  _id: string;
  courseOfferingId: string;
  calendarId: string;
  termCode: string;
  title: string;
  startsAt: Date;
  endsAt: Date;
  status: AttendanceSessionState;
  revision: number;
  createdBy: string;
  updatedBy: string;
  createdAt: Date;
  updatedAt: Date;
  closedAt?: Date;
  cancelledAt?: Date;
  cancellationReason?: string;
}

export interface AttendanceRecordDocument extends TenantOwnedDocument {
  _id: string;
  sessionId: string;
  courseOfferingId: string;
  enrollmentId: string;
  studentResourceId: string;
  status: AttendanceStatus;
  revision: number;
  recordedBy: string;
  recordedAt: Date;
  updatedAt: Date;
  reason?: string;
}

export interface AttendanceCorrectionDocument extends TenantOwnedDocument {
  _id: string;
  attendanceRecordId: string;
  sessionId: string;
  courseOfferingId: string;
  enrollmentId: string;
  studentResourceId: string;
  fromStatus: AttendanceStatus;
  toStatus: AttendanceStatus;
  fromRevision: number;
  toRevision: number;
  reason: string;
  changedBy: string;
  changedAt: Date;
}

export interface CreateAttendanceSessionInput {
  courseOfferingId: string;
  title: string;
  startsAt: string;
  endsAt: string;
}
export interface AttendanceSessionLifecycleInput { expectedUpdatedAt: string; }
export interface CancelAttendanceSessionInput extends AttendanceSessionLifecycleInput { reason: string; }
export interface RecordAttendanceInput {
  enrollmentId: string;
  status: AttendanceStatus;
  expectedRevision?: number;
  reason?: string;
}
