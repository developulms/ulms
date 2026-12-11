export function isPolicyList(value) {
  return Array.isArray(value) && value.every(item =>
    item && typeof item === "object" && !Array.isArray(item) &&
    typeof item._id === "string" && item._id.length > 0 &&
    typeof item.policyCode === "string" && /^[A-Z0-9_-]{2,32}$/.test(item.policyCode) &&
    Number.isInteger(item.version) && item.version > 0 &&
    typeof item.name === "string" &&
    ["draft", "published", "retired"].includes(item.status) &&
    typeof item.timezone === "string" &&
    typeof item.effectiveFrom === "string" &&
    (item.effectiveTo === null || typeof item.effectiveTo === "string") &&
    item.academicYearBoundary && Number.isInteger(item.academicYearBoundary.month) &&
    Number.isInteger(item.academicYearBoundary.day) &&
    item.termRules && ["minimumTerms","maximumTerms","minimumDurationDays","maximumDurationDays","minimumGapDays","maximumGapDays"].every(key => Number.isInteger(item.termRules[key])) &&
    Number.isInteger(item.registrationWindowDays) &&
    Number.isInteger(item.examinationWindowDays) &&
    Array.isArray(item.holidays) &&
    typeof (item.updatedAt ?? item.createdAt) === "string"
  );
}

export function isPolicyAuditPage(value) {
  return Array.isArray(value) && value.every(item =>
    item && typeof item === "object" && !Array.isArray(item) &&
    typeof item._id === "string" && item._id.length > 0 &&
    typeof item.policyId === "string" &&
    typeof item.policyCode === "string" &&
    Number.isInteger(item.version) &&
    ["draft-created", "draft-updated", "published", "retired"].includes(item.action) &&
    typeof item.actorId === "string" &&
    typeof item.occurredAt === "string"
  );
}

export function policyAuditCursor(page) {
  if (!Array.isArray(page) || page.length === 0) return null;
  const last = page[page.length - 1];
  if (!last || typeof last.occurredAt !== "string" || typeof last._id !== "string") return null;
  return { before: last.occurredAt, beforeId: last._id };
}

export function policyAuditHasDuplicateIds(existing, incoming) {
  const seen = new Set(existing);
  for (const item of incoming) {
    if (seen.has(item._id)) return true;
    seen.add(item._id);
  }
  return false;
}
