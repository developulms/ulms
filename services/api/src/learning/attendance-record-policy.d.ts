export type AttendanceStatus = "present" | "absent" | "late" | "excused";
export type AttendanceSource = "instructor" | "approved_import" | "device_check_in";
export type AttendanceRecordInput = {
  attendanceId: string; learnerId: string; offeringId: string; sessionId: string;
  status: AttendanceStatus; occurredAt: string; recordedAt: string;
  source: AttendanceSource; idempotencyKey: string; revision: number;
  correctionOf?: string; correctionReason?: string;
};
export type AttendanceRecord = Readonly<AttendanceRecordInput & { schemaVersion: 1 }>;
export function createAttendanceRecord(input: AttendanceRecordInput): AttendanceRecord;
