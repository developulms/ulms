const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const LIFECYCLE = new Set(["prospective", "active", "suspended", "withdrawn", "graduated", "alumni"]);
const NAME_FIELDS = ["givenName", "familyName", "preferredName"];

function isPlainObject(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}
function validName(value, required = false) {
  if (value === undefined && !required) return true;
  return typeof value === "string" && value.trim().length > 0 &&
    value.trim().length <= 120 && !/[\\u0000-\\u001f\\u007f]/.test(value);
}
function validInstant(value) {
  if (typeof value !== "string" || !/^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}(?:\\.\\d{1,3})?Z$/.test(value)) return false;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) && new Date(parsed).toISOString().replace(/\\.000Z$/, "Z") === value.replace(/\\.000Z$/, "Z");
}

/**
 * Validates the minimum student-profile domain contract.
 * Tenant ownership and user identity are supplied by trusted server context,
 * never by this profile payload.
 */
export function createStudentProfilePolicy(input) {
  if (!isPlainObject(input)) throw new TypeError("Student profile must be a plain object.");
  const allowed = new Set(["studentRecordId", "institutionalId", ...NAME_FIELDS, "status", "effectiveAt", "revision"]);
  for (const key of Object.keys(input)) {
    if (!allowed.has(key) || ["tenantId", "userId", "subjectId", "roles", "permissions", "password", "accessToken"].includes(key)) {
      throw new TypeError("Student profile contains an unsupported or security-owned field.");
    }
  }
  if (typeof input.studentRecordId !== "string" || !IDENTIFIER.test(input.studentRecordId)) {
    throw new TypeError("A valid student record identifier is required.");
  }
  if (typeof input.institutionalId !== "string" || !IDENTIFIER.test(input.institutionalId)) {
    throw new TypeError("A valid institutional student identifier is required.");
  }
  if (!validName(input.givenName, true) || !validName(input.familyName, true) || !validName(input.preferredName)) {
    throw new TypeError("Student names must be non-empty bounded text without control characters.");
  }
  if (!LIFECYCLE.has(input.status)) throw new TypeError("Student lifecycle status is invalid.");
  if (!validInstant(input.effectiveAt)) throw new TypeError("Profile effectiveAt must be a valid UTC ISO-8601 instant.");
  if (!Number.isSafeInteger(input.revision) || input.revision < 1) throw new TypeError("Profile revision must be a positive safe integer.");
  const profile = {
    schemaVersion: 1,
    studentRecordId: input.studentRecordId,
    institutionalId: input.institutionalId,
    givenName: input.givenName.trim(),
    familyName: input.familyName.trim(),
    status: input.status,
    effectiveAt: new Date(input.effectiveAt).toISOString(),
    revision: input.revision
  };
  if (input.preferredName !== undefined) profile.preferredName = input.preferredName.trim();
  return Object.freeze(profile);
}
