import { isCourseResults } from "./gradebook-results-contract.mjs";

export function isCourseResultSnapshot(value, expectedOffering) {
  if (!value || typeof value !== "object" || Array.isArray(value) ||
      Object.keys(value).some(key => ![
        "snapshotId", "courseOfferingId", "assessmentIds", "assessmentCount",
        "gradingScheme", "items", "createdBy", "createdAt", "sourceHash"
      ].includes(key)) ||
      typeof value.snapshotId !== "string" || !value.snapshotId.trim() ||
      typeof value.createdBy !== "string" || !value.createdBy.trim() ||
      typeof value.createdAt !== "string" || !Number.isFinite(Date.parse(value.createdAt)) ||
      typeof value.sourceHash !== "string" || !/^[a-f0-9]{64}$/.test(value.sourceHash)) return false;
  return isCourseResults({
    courseOfferingId: value.courseOfferingId,
    assessmentCount: value.assessmentCount,
    assessmentIds: value.assessmentIds,
    gradingScheme: value.gradingScheme,
    items: value.items,
    limit: 200
  }, expectedOffering);
}

export function isCourseResultSnapshotList(value, expectedOffering) {
  if (!value || typeof value !== "object" || Array.isArray(value) ||
      Object.keys(value).some(key => !["items", "limit", "hasMore", "nextCursor"].includes(key)) ||
      !Array.isArray(value.items) || value.items.length > 50 || value.limit !== 50 ||
      typeof value.hasMore !== "boolean" ||
      !(value.nextCursor === null || (typeof value.nextCursor === "string" && value.nextCursor.trim()))) return false;
  if (value.hasMore !== (value.nextCursor !== null)) return false;
  const ids = new Set();
  for (const snapshot of value.items) {
    if (!isCourseResultSnapshot(snapshot, expectedOffering) || ids.has(snapshot.snapshotId)) return false;
    ids.add(snapshot.snapshotId);
  }
  return !value.hasMore || value.nextCursor === value.items[value.items.length - 1]?.snapshotId;
}
