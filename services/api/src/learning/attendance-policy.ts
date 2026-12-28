import { types as utilTypes } from "node:util";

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
const INPUT_FIELDS = [
  "sessionState", "sessionStartsAt", "sessionEndsAt", "now", "requestedStatus",
  "existingStatus", "expectedRevision", "actualRevision", "actorPermissions", "reason"
] as const;
const REQUIRED_FIELDS = [
  "sessionState", "sessionStartsAt", "sessionEndsAt", "now", "requestedStatus", "actorPermissions"
] as const;

function invalid(): AttendancePolicyDecision {
  return Object.freeze({ allowed: false, code: "INVALID_INPUT" });
}
function deny(code: AttendancePolicyDenialCode): AttendancePolicyDecision {
  return Object.freeze({ allowed: false, code });
}
function allow(action: "record" | "correct" | "unchanged", status: AttendanceStatus): AttendancePolicyDecision {
  return Object.freeze({ allowed: true, action, status });
}
function safeDate(value: unknown): value is Date {
  if (utilTypes.isProxy(value) || !(value instanceof Date)) return false;
  try { return Number.isFinite(Date.prototype.getTime.call(value)); } catch { return false; }
}
function snapshotPermissions(value: unknown): readonly string[] | undefined {
  if (!Array.isArray(value) || utilTypes.isProxy(value) || Object.getPrototypeOf(value) !== Array.prototype) return undefined;
  try {
    const lengthDescriptor = Object.getOwnPropertyDescriptor(value, "length");
    if (!lengthDescriptor || !Object.prototype.hasOwnProperty.call(lengthDescriptor, "value") ||
        !Number.isSafeInteger(lengthDescriptor.value) || lengthDescriptor.value > 128) return undefined;
    const length = lengthDescriptor.value as number;
    const keys = Reflect.ownKeys(value);
    if (keys.length !== length + 1 || keys.some(key => key !== "length" &&
      (typeof key !== "string" || !/^(0|[1-9][0-9]*)$/.test(key) || Number(key) >= length))) return undefined;
    const permissions: string[] = [];
    for (let index = 0; index < length; index += 1) {
      const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
      if (!descriptor || !descriptor.enumerable || !Object.prototype.hasOwnProperty.call(descriptor, "value") ||
          typeof descriptor.value !== "string" || descriptor.value.length > 128 ||
          descriptor.value.trim() !== descriptor.value) return undefined;
      permissions.push(descriptor.value);
    }
    return Object.freeze(permissions);
  } catch { return undefined; }
}
function snapshotInput(value: unknown): Record<string, unknown> | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value) || utilTypes.isProxy(value)) return undefined;
  try {
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) return undefined;
    const keys = Reflect.ownKeys(value);
    if (keys.some(key => typeof key !== "string" || !INPUT_FIELDS.includes(key as typeof INPUT_FIELDS[number]))) return undefined;
    const snapshot: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
    for (const key of keys as string[]) {
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor || !descriptor.enumerable || !Object.prototype.hasOwnProperty.call(descriptor, "value")) return undefined;
      snapshot[key] = descriptor.value;
    }
    if (REQUIRED_FIELDS.some(field => !Object.prototype.hasOwnProperty.call(snapshot, field))) return undefined;
    const permissions = snapshotPermissions(snapshot.actorPermissions);
    if (!permissions) return undefined;
    snapshot.actorPermissions = permissions;
    return snapshot;
  } catch { return undefined; }
}
function validRevision(value: unknown): value is number {
  return Number.isSafeInteger(value) && (value as number) >= 0;
}
function hasPermission(permissions: readonly string[], permission: string): boolean {
  return permissions.includes(permission);
}

/**
 * Evaluate an attendance command from a detached, exact-shape data snapshot.
 * This pure policy does not authenticate actors, establish tenant context or persist data.
 * Callers must supply permissions from trusted authorization and persist accepted
 * changes with tenant scope, optimistic concurrency and audit/outbox evidence.
 */
export function evaluateAttendanceRecording(input: unknown): AttendancePolicyDecision {
  const value = snapshotInput(input);
  if (!value || !SESSION_STATE_SET.has(value.sessionState as string) ||
      !STATUS_SET.has(value.requestedStatus as string) ||
      !safeDate(value.sessionStartsAt) || !safeDate(value.sessionEndsAt) || !safeDate(value.now) ||
      Date.prototype.getTime.call(value.sessionEndsAt) <= Date.prototype.getTime.call(value.sessionStartsAt)) return invalid();

  const sessionState = value.sessionState as AttendanceSessionState;
  const requestedStatus = value.requestedStatus as AttendanceStatus;
  const permissions = value.actorPermissions as readonly string[];
  const startsAt = Date.prototype.getTime.call(value.sessionStartsAt);
  const endsAt = Date.prototype.getTime.call(value.sessionEndsAt);
  const now = Date.prototype.getTime.call(value.now);

  if (value.existingStatus !== undefined && !STATUS_SET.has(value.existingStatus as string)) return invalid();
  if (value.expectedRevision !== undefined && !validRevision(value.expectedRevision)) return invalid();
  if (value.actualRevision !== undefined && !validRevision(value.actualRevision)) return invalid();
  if (value.reason !== undefined && typeof value.reason !== "string") return invalid();

  if (sessionState === "cancelled") return deny("SESSION_CANCELLED");
  if (now < startsAt) return deny("SESSION_NOT_STARTED");
  if (sessionState === "scheduled") return deny("SESSION_NOT_OPEN");
  if (!hasPermission(permissions, MARK_PERMISSION)) return deny("MARK_PERMISSION_REQUIRED");
  if (requestedStatus === "excused" && !hasPermission(permissions, EXCUSE_PERMISSION)) return deny("EXCUSE_PERMISSION_REQUIRED");

  const hasExisting = value.existingStatus !== undefined;
  if (hasExisting && value.existingStatus === requestedStatus) return allow("unchanged", requestedStatus);
  const withinSession = sessionState === "open" && now <= endsAt;
  const correctionRequired = hasExisting || !withinSession;
  if (!correctionRequired) return allow("record", requestedStatus);
  if (!hasPermission(permissions, CORRECT_PERMISSION)) return deny("CORRECTION_PERMISSION_REQUIRED");
  if (typeof value.reason !== "string" || value.reason.trim().length < 10 || value.reason.trim().length > 500) {
    return deny("CORRECTION_REASON_REQUIRED");
  }
  if (hasExisting) {
    if (!validRevision(value.expectedRevision) || !validRevision(value.actualRevision)) return invalid();
    if (value.expectedRevision !== value.actualRevision) return deny("REVISION_CONFLICT");
  }
  return allow("correct", requestedStatus);
}
