import { createHash, timingSafeEqual } from "node:crypto";

const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:@/-]{0,127}$/;
const TIMESTAMP = /^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/;
const DIGEST = /^[a-f0-9]{64}$/;

function invalid(field, message) {
  throw new TypeError(field + " " + message);
}

function strictRecord(value, allowed, required, field) {
  let prototype;
  let keys;
  try {
    if (typeof value !== "object" || value === null || Array.isArray(value)) invalid(field, "must be a plain object.");
    prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) invalid(field, "must be a plain object.");
    keys = Reflect.ownKeys(value);
  } catch (error) {
    if (error instanceof TypeError && /must be a plain object|unsupported fields/.test(error.message)) throw error;
    invalid(field, "could not be safely inspected.");
  }

  const snapshot = Object.create(null);
  for (const key of keys) {
    if (typeof key !== "string" || !allowed.includes(key)) invalid(field, "contains unsupported fields.");
    let descriptor;
    try {
      descriptor = Object.getOwnPropertyDescriptor(value, key);
    } catch {
      invalid(field, "could not be safely inspected.");
    }
    if (!descriptor || !descriptor.enumerable || !("value" in descriptor)) {
      invalid(field, "must contain only own enumerable data properties; accessor properties and non-enumerable properties are not allowed.");
    }
    snapshot[key] = descriptor.value;
  }
  for (const key of required) {
    if (!Object.prototype.hasOwnProperty.call(snapshot, key)) invalid(field + "." + key, "is required.");
  }
  return snapshot;
}

function strictArray(value, field, maximum) {
  let prototype;
  let keys;
  let lengthDescriptor;
  try {
    if (!Array.isArray(value)) invalid(field, "must be an array.");
    prototype = Object.getPrototypeOf(value);
    if (prototype !== Array.prototype) invalid(field, "must be a plain array.");
    keys = Reflect.ownKeys(value);
    lengthDescriptor = Object.getOwnPropertyDescriptor(value, "length");
  } catch (error) {
    if (error instanceof TypeError && /must be an array|plain array/.test(error.message)) throw error;
    invalid(field, "could not be safely inspected.");
  }

  if (!lengthDescriptor || !("value" in lengthDescriptor) ||
      !Number.isSafeInteger(lengthDescriptor.value) || lengthDescriptor.value < 0 ||
      lengthDescriptor.value > maximum) {
    invalid(field, "has an invalid length.");
  }

  const length = lengthDescriptor.value;
  if (keys.length !== length + 1 || !keys.includes("length")) {
    invalid(field, "must be dense and cannot contain extra properties.");
  }

  const snapshot = [];
  for (let index = 0; index < length; index += 1) {
    let descriptor;
    try {
      descriptor = Object.getOwnPropertyDescriptor(value, String(index));
    } catch {
      invalid(field, "could not be safely inspected.");
    }
    if (!descriptor || !descriptor.enumerable || !("value" in descriptor)) {
      invalid(field, "must be dense and contain only data elements.");
    }
    snapshot.push(descriptor.value);
  }
  return snapshot;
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
  const datePart = typeof value === "string" ? value.slice(0, 10) : "";
  const calendarDate = /^\d{4}-\d{2}-\d{2}$/.test(datePart) ? new Date(datePart + "T00:00:00.000Z") : null;
  if (typeof value !== "string" || !TIMESTAMP.test(value) || !calendarDate || !Number.isFinite(calendarDate.getTime()) || calendarDate.toISOString().slice(0, 10) !== datePart || !Number.isFinite(Date.parse(value))) {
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
  const recordInputs = strictArray(source.records, "records", 1000);
  if (recordInputs.length === 0) invalid("records", "must be a non-empty array with at most 1000 items.");
  const studentId = identifier(source.studentId, "studentId");
  const transcriptRevision = positiveInteger(source.transcriptRevision, "transcriptRevision");
  const issuedAt = timestamp(source.issuedAt, "issuedAt");
  const ids = new Set();
  const attempts = new Set();
  const records = recordInputs.map((value, index) => {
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
