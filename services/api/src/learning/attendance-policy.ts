export const ATTENDANCE_STATUSES = ["present", "late", "absent", "excused"] as const;
export const ATTENDANCE_SESSION_STATES = ["scheduled", "open", "closed", "cancelled"] as const;
export type AttendanceStatus = typeof ATTENDANCE_STATUSES[number];
export type AttendanceSessionState = typeof ATTENDANCE_SESSION_STATES[number];
export interface AttendanceRecordingPolicyInput {
  readonly sessionState: AttendanceSessionState;
  readonly sessionStartsAt: Date;
  readonly sessionEndsAt: Date;
  readonly now: Date;
  readonly requestedStatus: AttendanceStatus;
  readonly existingStatus?: AttendanceStatus;
  readonly expectedRevision?: number;
  readonly actualRevision?: number;
  readonly actorPermissions: readonly string[];
  readonly reason?: string;
}
export type AttendancePolicyDenialCode =
  | "INVALID_INPUT" | "SESSION_CANCELLED" | "SESSION_NOT_STARTED"
  | "MARK_PERMISSION_REQUIRED" | "CORRECTION_PERMISSION_REQUIRED"
  | "EXCUSE_PERMISSION_REQUIRED" | "CORRECTION_REASON_REQUIRED" | "REVISION_CONFLICT";
export type AttendancePolicyDecision =
  | { readonly allowed: true; readonly action: "record" | "correct" | "unchanged"; readonly status: AttendanceStatus }
  | { readonly allowed: false; readonly code: AttendancePolicyDenialCode };
const STATUSES = new Set<string>(ATTENDANCE_STATUSES);
const SESSION_STATES = new Set<string>(ATTENDANCE_SESSION_STATES);
function validDate(value: unknown): value is Date {
  return value instanceof Date && Number.isFinite(value.getTime());
}
function validRevision(value: unknown): value is number {
  return Number.isSafeInteger(value) && (value as number) >= 0;
}
function hasPermission(permissions: readonly string[], permission: string): boolean {
  return Array.isArray(permissions) && permissions.includes(permission);
}
/**
 * Pure attendance policy only. It does not authenticate actors, establish tenant
 * context or persist data. Callers must obtain permissions from trusted
 * authorization and persist changes with tenant scope, optimistic concurrency,
 * immutable audit history and transactional outbox evidence.
 */
export function evaluateAttendanceRecording(input: AttendanceRecordingPolicyInput): AttendancePolicyDecision {
  if (
    !input || !SESSION_STATES.has(input.sessionState) || !STATUSES.has(input.requestedStatus) ||
    !validDate(input.sessionStartsAt) || !validDate(input.sessionEndsAt) || !validDate(input.now) ||
    input.sessionEndsAt.getTime() <= input.sessionStartsAt.getTime() ||
    !Array.isArray(input.actorPermissions) ||
    input.actorPermissions.some((p) => typeof p !== "string" || p.trim() !== p)
  ) return { allowed: false, code: "INVALID_INPUT" };

  if (input.sessionState === "cancelled") return { allowed: false, code: "SESSION_CANCELLED" };
  if (input.now.getTime() < input.sessionStartsAt.getTime()) return { allowed: false, code: "SESSION_NOT_STARTED" };
  if (!hasPermission(input.actorPermissions, "attendance.mark")) {
    return { allowed: false, code: "MARK_PERMISSION_REQUIRED" };
  }
  if (input.requestedStatus === "excused" && !hasPermission(input.actorPermissions, "attendance.excuse")) {
    return { allowed: false, code: "EXCUSE_PERMISSION_REQUIRED" };
  }

  const hasExisting = input.existingStatus !== undefined;
  if (hasExisting && !STATUSES.has(input.existingStatus as string)) return { allowed: false, code: "INVALID_INPUT" };
  if (hasExisting && input.existingStatus === input.requestedStatus) {
    return { allowed: true, action: "unchanged", status: input.requestedStatus };
  }

  const inWindow = input.sessionState === "open" && input.now.getTime() <= input.sessionEndsAt.getTime();
  const correction = hasExisting || !inWindow;
  if (!correction) return { allowed: true, action: "record", status: input.requestedStatus };
  if (!hasPermission(input.actorPermissions, "attendance.correct")) {
    return { allowed: false, code: "CORRECTION_PERMISSION_REQUIRED" };
  }
  if (typeof input.reason !== "string" || input.reason.trim().length < 10 || input.reason.trim().length > 500) {
    return { allowed: false, code: "CORRECTION_REASON_REQUIRED" };
  }
  if (hasExisting) {
    if (!validRevision(input.expectedRevision) || !validRevision(input.actualRevision)) {
      return { allowed: false, code: "INVALID_INPUT" };
    }
    if (input.expectedRevision !== input.actualRevision) return { allowed: false, code: "REVISION_CONFLICT" };
  }
  return { allowed: true, action: "correct", status: input.requestedStatus };
}
