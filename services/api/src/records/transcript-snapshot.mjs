import { createHash, timingSafeEqual } from "node:crypto";

const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:@/-]{0,127}$/;
const TIMESTAMP = /^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/;
const DIGEST = /^[a-f0-9]{64}$/;

function invalid(field, message) {
  throw new TypeError(field + " " + message);
}

function strictRecord(value, allowed, required, field) {
  if (typeof value !== "object" || value === null || Array.isArray(value)) invalid(field, "must be a plain object.");
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) invalid(field, "must be a plain object.");
  const keys = Reflect.ownKeys(value);
  for (const key of keys) {
    if (typeof key !== "string" || !allowed.includes(key)) invalid(field, "contains unsupported fields.");
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor || !("value" in descriptor)) invalid(field, "cannot contain accessor properties.");
  }
  for (const key of required) {
    if (!Object.prototype.hasOwnProperty.call(value, key)) invalid(field + "." + key, "is required.");
  }
  return value;
}

function text(value, field, max = 200) {
  if (typeof value !== "string" || value.length === 0 || value.trim() !== value || value.length > max) {
    invalid(field, "must be a bounded, non-empty trimmed string.");
  }
  return value;
}

function identifier(value, field) {
  if (typeof value !== "string" || !IDENTIFIER.test(value) || value.trim() !== value) {
    invalid(field, "must be a valid identifier.");
  }
  return value;
}

function positiveInteger(value, field) {
  if (!Number.isSafeInteger(value) || value < 1) invalid(field, "must be a positive safe integer.");
  return value;
}

function credits(value, field) {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0 || value > 1000 || Math.round(value * 1000) / 1000 !== value) {
    invalid(field, "must be a positive credit value with at most three decimal places.");
  }
  return value;
}

function timestamp(value, field) {
  const datePart = typeof value === "string" ? value.slice(0, 10) : "";\n  const calendarDate = /^\\d{4}-\\d{2}-\\d{2}$/.test(datePart) ? new Date(datePart + "T00:00:00.000Z") : null;\n  if (typeof value !== "string" || !TIMESTAMP.test(value) || !calendarDate || !Number.isFinite(calendarDate.getTime()) || calendarDate.toISOString().slice(0, 10) !== datePart || !Number.isFinite(Date.parse(value))) {
    invalid(field, "must be a valid ISO-8601 timestamp with an explicit timezone.");
  }
  return new Date(value).toISOString();
}

function canonical(value) {
  if (Array.isArray(value)) return "[" + value.map(canonical).join(",") + "]";
  if (value && typeof value === "object") {
    return "{" + Object.keys(value).sort().map(key => JSON.stringify(key) + ":" + canonical(value[key])).join(",") + "}";
  }
  const encoded = JSON.stringify(value);
  if (encoded === undefined) throw new TypeError("snapshot contains a non-canonical value.");
  return encoded;
}

function normalizeRecord(value, index) {
  const record = strictRecord(
    value,
    ["sourceResultId", "courseOfferingId", "courseCode", "courseTitle", "attempt", "credits", "gradeCode", "gradeLabel", "finalizedAt"],
    ["sourceResultId", "courseOfferingId", "courseCode", "courseTitle", "attempt", "credits", "gradeCode", "gradeLabel", "finalizedAt"],
    "records[" + index + "]"
  );
  return Object.freeze({
    sourceResultId: identifier(record.sourceResultId, "sourceResultId"),
    courseOfferingId: identifier(record.courseOfferingId, "courseOfferingId"),
    courseCode: text(record.courseCode, "courseCode", 40),
    courseTitle: text(record.courseTitle, "courseTitle"),
    attempt: positiveInteger(record.attempt, "attempt"),
    credits: credits(record.credits, "credits"),
    gradeCode: text(record.gradeCode, "gradeCode", 24),
    gradeLabel: text(record.gradeLabel, "gradeLabel", 80),
    finalizedAt: timestamp(record.finalizedAt, "finalizedAt")
  });
}

/** Creates a deterministic immutable snapshot. The SHA-256 digest is a checksum, not a signature. */
export function createTranscriptSnapshot(input, trustedTenantId) {
  const tenantId = identifier(trustedTenantId, "trustedTenantId");
  const source = strictRecord(input, ["studentId", "transcriptRevision", "issuedAt", "records"], ["studentId", "transcriptRevision", "issuedAt", "records"], "transcript input");
  if (!Array.isArray(source.records) || source.records.length === 0 || source.records.length > 1000) {
    invalid("records", "must be a non-empty array with at most 1000 items.");
  }
  const studentId = identifier(source.studentId, "studentId");
  const transcriptRevision = positiveInteger(source.transcriptRevision, "transcriptRevision");
  const issuedAt = timestamp(source.issuedAt, "issuedAt");
  const ids = new Set();
  const attempts = new Set();
  const records = source.records.map((value, index) => {
    const record = normalizeRecord(value, index);
    if (ids.has(record.sourceResultId)) throw new RangeError("duplicate sourceResultId: " + record.sourceResultId);
    ids.add(record.sourceResultId);
    const attemptKey = record.courseOfferingId + "::" + record.attempt;
    if (attempts.has(attemptKey)) throw new RangeError("duplicate course offering attempt: " + attemptKey);
    attempts.add(attemptKey);
    return record;
  }).sort((a, b) => a.courseCode < b.courseCode ? -1 : a.courseCode > b.courseCode ? 1 :
    a.attempt - b.attempt || (a.sourceResultId < b.sourceResultId ? -1 : a.sourceResultId > b.sourceResultId ? 1 : 0));

  const payload = Object.freeze({
    schemaVersion: 1,
    tenantId,
    studentId,
    transcriptRevision,
    issuedAt,
    records: Object.freeze(records)
  });
  const digest = createHash("sha256").update(canonical(payload)).digest("hex");
  return Object.freeze({ ...payload, digestAlgorithm: "sha256", digest });
}

export function verifyTranscriptSnapshot(snapshot) {
  try {
    const source = strictRecord(
      snapshot,
      ["schemaVersion", "tenantId", "studentId", "transcriptRevision", "issuedAt", "records", "digestAlgorithm", "digest"],
      ["schemaVersion", "tenantId", "studentId", "transcriptRevision", "issuedAt", "records", "digestAlgorithm", "digest"],
      "snapshot"
    );
    if (source.schemaVersion !== 1 || source.digestAlgorithm !== "sha256" || typeof source.digest !== "string" || !DIGEST.test(source.digest)) return false;
    const rebuilt = createTranscriptSnapshot({
      studentId: source.studentId,
      transcriptRevision: source.transcriptRevision,
      issuedAt: source.issuedAt,
      records: source.records
    }, source.tenantId);
    return timingSafeEqual(Buffer.from(rebuilt.digest, "hex"), Buffer.from(source.digest, "hex"));
  } catch {
    return false;
  }
}
