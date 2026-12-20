const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,119}$/;
const UTC_INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/;
const STATUSES = new Set(["present", "absent", "late", "excused"]);
const SOURCES = new Set(["instructor", "approved_import", "device_check_in"]);

function isPlainObject(value: unknown): value is Record<string, any> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}
function isUtcInstant(value: unknown): value is string {
  if (typeof value !== "string" || !UTC_INSTANT.test(value)) return false;
  const milliseconds = Date.parse(value);
  return Number.isFinite(milliseconds) &&
    new Date(milliseconds).toISOString().replace(/\.000Z$/, "Z") === value.replace(/\.000Z$/, "Z");
}
function isIdentifier(value: unknown): value is string {
  return typeof value === "string" && IDENTIFIER.test(value);
}

/**
 * Validates an immutable attendance event. Tenant identity and actor identity
 * must be supplied by trusted server context, never by this client payload.
 */
export function createAttendanceRecord(input: unknown) {
  if (!isPlainObject(input)) throw new TypeError("Attendance record must be a plain object.");
  const allowed = new Set([
    "attendanceId", "learnerId", "offeringId", "sessionId", "status",
    "occurredAt", "recordedAt", "source", "idempotencyKey", "revision",
    "correctionOf", "correctionReason"
  ]);
  if (Object.keys(input).some(key => !allowed.has(key))) {
    throw new TypeError("Attendance record contains unsupported fields.");
  }
  for (const field of ["attendanceId", "learnerId", "offeringId", "sessionId", "idempotencyKey"]) {
    if (!isIdentifier(input[field])) throw new TypeError(field + " must be a valid identifier.");
  }
  if (!STATUSES.has(input.status)) throw new TypeError("Attendance status is invalid.");
  if (!isUtcInstant(input.occurredAt) || !isUtcInstant(input.recordedAt)) {
    throw new TypeError("Attendance event and recording times must be valid UTC instants.");
  }
  if (Date.parse(input.recordedAt) < Date.parse(input.occurredAt)) {
    throw new TypeError("Recording time cannot precede the attendance event.");
  }
  if (!SOURCES.has(input.source)) throw new TypeError("Attendance source is unsupported.");
  if (!Number.isSafeInteger(input.revision) || input.revision < 1 || input.revision > 1000000) {
    throw new TypeError("Attendance revision must be a positive bounded integer.");
  }
  const hasCorrection = input.correctionOf !== undefined || input.correctionReason !== undefined;
  if (hasCorrection) {
    if (!isIdentifier(input.correctionOf) || input.correctionOf === input.attendanceId) {
      throw new TypeError("A correction must reference a different prior attendance record.");
    }
    if (typeof input.correctionReason !== "string" || input.correctionReason.trim().length < 8 ||
        input.correctionReason.trim().length > 500 || /[\u0000-\u001f\u007f]/.test(input.correctionReason)) {
      throw new TypeError("A correction requires a bounded explanatory reason.");
    }
    if (input.revision < 2) throw new TypeError("A correction must advance the record revision.");
  }
  const record: Record<string, any> = {
    schemaVersion: 1,
    attendanceId: input.attendanceId,
    learnerId: input.learnerId,
    offeringId: input.offeringId,
    sessionId: input.sessionId,
    status: input.status,
    occurredAt: new Date(input.occurredAt).toISOString(),
    recordedAt: new Date(input.recordedAt).toISOString(),
    source: input.source,
    idempotencyKey: input.idempotencyKey,
    revision: input.revision
  };
  if (hasCorrection) {
    record.correctionOf = input.correctionOf;
    record.correctionReason = input.correctionReason.trim();
  }
  return Object.freeze(record);
}
