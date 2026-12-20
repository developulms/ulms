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
  | "INVALID_INPUT" | "SESSION_CANCELLED" | "SESSION_NOT_STARTED" | "SESSION_NOT_OPEN"
  | "MARK_PERMISSION_REQUIRED" | "CORRECTION_PERMISSION_REQUIRED"
  | "EXCUSE_PERMISSION_REQUIRED" | "CORRECTION_REASON_REQUIRED" | "REVISION_CONFLICT";
export type AttendancePolicyDecision =
  | { readonly allowed: true; readonly action: "record" | "correct" | "unchanged"; readonly status: AttendanceStatus }
  | { readonly allowed: false; readonly code: AttendancePolicyDenialCode };
const STATUS_SET = new Set<string>(ATTENDANCE_STATUSES);
const SESSION_STATE_SET = new Set<string>(ATTENDANCE_SESSION_STATES);
const MARK_PERMISSION = "attendance.mark";
const CORRECT_PERMISSION = "attendance.correct";
const EXCUSE_PERMISSION = "attendance.excuse";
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
 * Evaluate whether an authenticated actor may record or correct attendance.
 * This pure policy does not persist data or establish identity/tenant context.
 * Callers must supply permissions from trusted authorization and persist accepted
 * changes with tenant scope, optimistic concurrency and audit/outbox evidence.
 */
export function evaluateAttendanceRecording(input: AttendanceRecordingPolicyInput): AttendancePolicyDecision {
  if (
    !input || !SESSION_STATE_SET.has(input.sessionState) || !STATUS_SET.has(input.requestedStatus) ||
    !validDate(input.sessionStartsAt) || !validDate(input.sessionEndsAt) || !validDate(input.now) ||
    input.sessionEndsAt.getTime() <= input.sessionStartsAt.getTime() ||
    !Array.isArray(input.actorPermissions) ||
    input.actorPermissions.some((permission) => typeof permission !== "string" || permission.trim() !== permission)
  ) return { allowed: false, code: "INVALID_INPUT" };

  if (input.sessionState === "cancelled") return { allowed: false, code: "SESSION_CANCELLED" };
  if (input.now.getTime() < input.sessionStartsAt.getTime()) return { allowed: false, code: "SESSION_NOT_STARTED" };
  if (input.sessionState === "scheduled") return { allowed: false, code: "SESSION_NOT_OPEN" };
  if (!hasPermission(input.actorPermissions, MARK_PERMISSION)) {
    return { allowed: false, code: "MARK_PERMISSION_REQUIRED" };
  }
  if (input.requestedStatus === "excused" && !hasPermission(input.actorPermissions, EXCUSE_PERMISSION)) {
    return { allowed: false, code: "EXCUSE_PERMISSION_REQUIRED" };
  }

  const hasExisting = input.existingStatus !== undefined;
  if (hasExisting && !STATUS_SET.has(input.existingStatus as string)) {
    return { allowed: false, code: "INVALID_INPUT" };
  }
  if (hasExisting && input.existingStatus === input.requestedStatus) {
    return { allowed: true, action: "unchanged", status: input.requestedStatus };
  }

  const withinSession = input.sessionState === "open" && input.now.getTime() <= input.sessionEndsAt.getTime();
  const correctionRequired = hasExisting || !withinSession;
  if (!correctionRequired) return { allowed: true, action: "record", status: input.requestedStatus };

  if (!hasPermission(input.actorPermissions, CORRECT_PERMISSION)) {
    return { allowed: false, code: "CORRECTION_PERMISSION_REQUIRED" };
  }
  if (typeof input.reason !== "string" || input.reason.trim().length < 10 || input.reason.trim().length > 500) {
    return { allowed: false, code: "CORRECTION_REASON_REQUIRED" };
  }
  if (hasExisting) {
    if (!validRevision(input.expectedRevision) || !validRevision(input.actualRevision)) {
      return { allowed: false, code: "INVALID_INPUT" };
    }
    if (input.expectedRevision !== input.actualRevision) {
      return { allowed: false, code: "REVISION_CONFLICT" };
    }
  }
  return { allowed: true, action: "correct", status: input.requestedStatus };
}
