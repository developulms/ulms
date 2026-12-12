const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;

export function isCourseResultReleaseEvent(value, expectedOffering, expectedSnapshot) {
  if (!value || typeof value !== "object" || Array.isArray(value) ||
      Object.keys(value).some(key => ![
        "releaseEventId", "courseOfferingId", "snapshotId", "sourceHash", "eventType",
        "previousReleaseEventId", "idempotencyKey", "actorSubjectId", "reason",
        "occurredAt", "integrityHash"
      ].includes(key))) return false;
  return typeof value.releaseEventId === "string" && UUID.test(value.releaseEventId) &&
    value.courseOfferingId === expectedOffering &&
    typeof value.snapshotId === "string" && UUID.test(value.snapshotId) &&
    (expectedSnapshot === undefined || value.snapshotId === expectedSnapshot) &&
    typeof value.sourceHash === "string" && /^[a-f0-9]{64}$/.test(value.sourceHash) &&
    ["RELEASE", "SUPERSEDE", "REVOKE"].includes(value.eventType) &&
    (value.previousReleaseEventId === undefined || (typeof value.previousReleaseEventId === "string" && UUID.test(value.previousReleaseEventId))) &&
    typeof value.idempotencyKey === "string" && UUID.test(value.idempotencyKey) &&
    typeof value.actorSubjectId === "string" && IDENTIFIER.test(value.actorSubjectId) &&
    typeof value.reason === "string" && value.reason.trim().length >= 5 && value.reason.length <= 2000 &&
    typeof value.occurredAt === "string" && Number.isFinite(Date.parse(value.occurredAt)) &&
    typeof value.integrityHash === "string" && /^[a-f0-9]{64}$/.test(value.integrityHash);
}

export function isCourseResultReleaseHistory(value, expectedOffering) {
  if (!value || typeof value !== "object" || Array.isArray(value) ||
      Object.keys(value).some(key => !["items", "limit", "hasMore", "nextCursor"].includes(key)) ||
      value.limit !== 50 || typeof value.hasMore !== "boolean" ||
      !Array.isArray(value.items) || value.items.length > 50) return false;
  if (value.hasMore !== (value.nextCursor !== null)) return false;
  if (value.nextCursor !== null && (typeof value.nextCursor !== "string" || !UUID.test(value.nextCursor))) return false;
  const ids = new Set();
  for (let index = 0; index < value.items.length; index += 1) {
    const event = value.items[index];
    if (!isCourseResultReleaseEvent(event, expectedOffering) || ids.has(event.releaseEventId)) return false;
    if (index < value.items.length - 1 && event.previousReleaseEventId !== value.items[index + 1].releaseEventId) return false;
    ids.add(event.releaseEventId);
  }
  if (value.hasMore && value.items.length !== 50) return false;
  if (value.items.length && value.hasMore && value.nextCursor !== value.items[value.items.length - 1].releaseEventId) return false;
  return true;
}

export function isReleasedCourseResults(value, expectedOffering) {
  if (!value || typeof value !== "object" || Array.isArray(value) ||
      value.courseOfferingId !== expectedOffering) return false;
  if (value.status === "NOT_RELEASED") {
    return value.releaseEventId === null && value.snapshot === null;
  }
  if (value.status === "REVOKED") {
    return typeof value.releaseEventId === "string" && UUID.test(value.releaseEventId) && value.snapshot === null;
  }
  if (value.status !== "RELEASED" || typeof value.releaseEventId !== "string" || !UUID.test(value.releaseEventId) ||
      !Number.isInteger(value.releaseVersion) || value.releaseVersion < 1 ||
      typeof value.releasedAt !== "string" || !Number.isFinite(Date.parse(value.releasedAt)) ||
      typeof value.releasedBy !== "string" || !IDENTIFIER.test(value.releasedBy) ||
      !value.snapshot || typeof value.snapshot !== "object" || Array.isArray(value.snapshot)) return false;
  const snapshot = value.snapshot;
  return snapshot.courseOfferingId === expectedOffering &&
    typeof snapshot.snapshotId === "string" && UUID.test(snapshot.snapshotId) &&
    typeof snapshot.sourceHash === "string" && /^[a-f0-9]{64}$/.test(snapshot.sourceHash) &&
    Array.isArray(snapshot.items) && snapshot.items.length <= 200;
}
