import { createHash } from "node:crypto";
function text(value, field, max = 200) {
  if (typeof value !== "string" || value.length === 0 || value.trim() !== value || value.length > max) throw new TypeError(field + " must be a non-empty trimmed string");
  return value;
}
function positiveNumber(value, field) {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) throw new TypeError(field + " must be a finite positive number");
  return value;
}
function positiveInteger(value, field) {
  if (!Number.isSafeInteger(value) || value < 1) throw new TypeError(field + " must be a positive safe integer");
  return value;
}
function timestamp(value, field) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T/.test(value) || !Number.isFinite(Date.parse(value))) throw new TypeError(field + " must be a valid ISO-8601 timestamp");
  return new Date(value).toISOString();
}
function canonical(value) {
  if (Array.isArray(value)) return "[" + value.map(canonical).join(",") + "]";
  if (value && typeof value === "object") return "{" + Object.keys(value).sort().map(key => JSON.stringify(key) + ":" + canonical(value[key])).join(",") + "}";
  return JSON.stringify(value);
}
/** Creates a deterministic immutable snapshot. The digest is a checksum, not a signature. */
export function createTranscriptSnapshot(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new TypeError("transcript input must be an object");
  if (!Array.isArray(input.records) || input.records.length === 0) throw new TypeError("records must be a non-empty array");
  const tenantId=text(input.tenantId,"tenantId"), studentId=text(input.studentId,"studentId");
  const transcriptRevision=positiveInteger(input.transcriptRevision,"transcriptRevision");
  const issuedAt=timestamp(input.issuedAt,"issuedAt");
  const ids=new Set(), attempts=new Set();
  const records=input.records.map((record,index) => {
    if (!record || typeof record !== "object" || Array.isArray(record)) throw new TypeError("record " + index + " must be an object");
    const item={
      sourceResultId:text(record.sourceResultId,"sourceResultId"),
      courseOfferingId:text(record.courseOfferingId,"courseOfferingId"),
      courseCode:text(record.courseCode,"courseCode",40),
      courseTitle:text(record.courseTitle,"courseTitle"),
      attempt:positiveInteger(record.attempt,"attempt"),
      credits:positiveNumber(record.credits,"credits"),
      gradeCode:text(record.gradeCode,"gradeCode",24),
      gradeLabel:text(record.gradeLabel,"gradeLabel",80),
      finalizedAt:timestamp(record.finalizedAt,"finalizedAt")
    };
    if (ids.has(item.sourceResultId)) throw new RangeError("duplicate sourceResultId: " + item.sourceResultId);
    ids.add(item.sourceResultId);
    const key=item.courseOfferingId + "::" + item.attempt;
    if (attempts.has(key)) throw new RangeError("duplicate course offering attempt: " + key);
    attempts.add(key);
    return Object.freeze(item);
  }).sort((a,b)=>a.courseCode.localeCompare(b.courseCode)||a.attempt-b.attempt||a.sourceResultId.localeCompare(b.sourceResultId));
  const payload=Object.freeze({schemaVersion:1,tenantId,studentId,transcriptRevision,issuedAt,records:Object.freeze(records)});
  const digest=createHash("sha256").update(canonical(payload)).digest("hex");
  return Object.freeze({...payload,digestAlgorithm:"sha256",digest});
}
export function verifyTranscriptSnapshot(snapshot) {
  if (!snapshot || typeof snapshot !== "object" || snapshot.schemaVersion !== 1 || snapshot.digestAlgorithm !== "sha256" || typeof snapshot.digest !== "string") return false;
  const {digest,digestAlgorithm,...payload}=snapshot;
  const expected=createHash("sha256").update(canonical(payload)).digest("hex");
  return /^[a-f0-9]{64}$/.test(digest)&&digest===expected;
}
