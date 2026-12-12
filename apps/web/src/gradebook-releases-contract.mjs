const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isCourseResultReleaseList(value, expectedOffering) {
  if (!value || typeof value !== "object" || Array.isArray(value) ||
      Object.keys(value).some(key => !["items", "limit"].includes(key)) ||
      value.limit !== 100 || !Array.isArray(value.items) || value.items.length > 100) return false;
  const eventIds = new Set();
  for (const item of value.items) {
    if (!item || typeof item !== "object" || Array.isArray(item) ||
        Object.keys(item).some(key => ![
          "releaseEventId", "snapshotId", "courseOfferingId", "status", "releasedBy",
          "releasedAt", "reason", "studentCount", "revokedAt", "revokedBy", "revocationReason"
        ].includes(key)) ||
        typeof item.releaseEventId !== "string" || !UUID.test(item.releaseEventId) ||
        eventIds.has(item.releaseEventId) ||
        typeof item.snapshotId !== "string" || !UUID.test(item.snapshotId) ||
        item.courseOfferingId !== expectedOffering ||
        !["released", "superseded", "revoked"].includes(item.status) ||
        typeof item.releasedBy !== "string" || !item.releasedBy.trim() ||
        typeof item.releasedAt !== "string" || !Number.isFinite(Date.parse(item.releasedAt)) ||
        typeof item.reason !== "string" || item.reason.trim().length < 10 || item.reason.length > 500 ||
        !Number.isInteger(item.studentCount) || item.studentCount < 1 || item.studentCount > 200 ||
        (item.revokedAt !== undefined && !Number.isFinite(Date.parse(item.revokedAt))) ||
        (item.revokedBy !== undefined && (typeof item.revokedBy !== "string" || !item.revokedBy.trim())) ||
        (item.revocationReason !== undefined && (typeof item.revocationReason !== "string" || item.revocationReason.trim().length < 10))) return false;
    if (item.status === "revoked" && (!item.revokedAt || !item.revokedBy || !item.revocationReason)) return false;
    if (item.status !== "revoked" && (item.revokedAt || item.revokedBy || item.revocationReason)) return false;
    eventIds.add(item.releaseEventId);
  }
  return true;
}
