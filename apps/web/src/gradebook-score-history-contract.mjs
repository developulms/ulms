export function isGradeScoreHistoryList(value, offeringId, assessmentId, enrollmentId) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const page = value;
  if (Object.keys(page).some(key => key !== "items" && key !== "limit") ||
      !Array.isArray(page.items) || page.items.length > 100 ||
      page.limit !== 100) return false;
  const revisions = new Set();
  return page.items.every(raw => {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return false;
    const item = raw;
    if (Object.keys(item).some(key => ![
      "_id", "courseOfferingId", "assessmentId", "enrollmentId", "scoreEntryId",
      "revision", "previousScore", "score", "actorSubjectId", "occurredAt"
    ].includes(key)) ||
        typeof item._id !== "string" || !item._id.trim() || item._id.length > 128 ||
        item.courseOfferingId !== offeringId || item.assessmentId !== assessmentId ||
        item.enrollmentId !== enrollmentId ||
        typeof item.scoreEntryId !== "string" || !item.scoreEntryId.trim() || item.scoreEntryId.length > 128 ||
        !Number.isSafeInteger(item.revision) || item.revision < 1 || revisions.has(item.revision) ||
        !(item.previousScore === null || (typeof item.previousScore === "number" &&
          Number.isFinite(item.previousScore) && item.previousScore >= 0)) ||
        typeof item.score !== "number" || !Number.isFinite(item.score) || item.score < 0 ||
        typeof item.actorSubjectId !== "string" || !item.actorSubjectId.trim() || item.actorSubjectId.length > 128 ||
        typeof item.occurredAt !== "string" || !Number.isFinite(Date.parse(item.occurredAt))) return false;
    revisions.add(item.revision);
    return true;
  });
}
