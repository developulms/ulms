const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const RESPONSIBILITY_KEY = /^[a-z][a-z0-9._-]{1,79}$/;
function requiredText(value, field) {
  if (typeof value !== "string" || value.trim() !== value || value.length === 0 || value.length > 160) throw new TypeError(field + " must be a non-empty, trimmed string of at most 160 characters");
  return value;
}
function dateOnly(value, field) {
  if (typeof value !== "string" || !DATE_ONLY.test(value)) throw new TypeError(field + " must use YYYY-MM-DD");
  const parsed = new Date(value + "T00:00:00.000Z");
  if (Number.isNaN(parsed.valueOf()) || parsed.toISOString().slice(0, 10) !== value) throw new RangeError(field + " is not a valid calendar date");
  return value;
}
/** Dates are date-only; effectiveTo is inclusive and null means open-ended. */
export function normalizeResponsibilityAssignment(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new TypeError("assignment must be an object");
  const assignment = {
    assignmentId: requiredText(input.assignmentId, "assignmentId"),
    staffId: requiredText(input.staffId, "staffId"),
    organizationUnitId: requiredText(input.organizationUnitId, "organizationUnitId"),
    responsibilityKey: requiredText(input.responsibilityKey, "responsibilityKey"),
    effectiveFrom: dateOnly(input.effectiveFrom, "effectiveFrom"),
    effectiveTo: input.effectiveTo == null ? null : dateOnly(input.effectiveTo, "effectiveTo"),
  };
  if (!RESPONSIBILITY_KEY.test(assignment.responsibilityKey)) throw new TypeError("responsibilityKey must be a lowercase stable key");
  if (assignment.effectiveTo !== null && assignment.effectiveTo < assignment.effectiveFrom) throw new RangeError("effectiveTo must not precede effectiveFrom");
  return Object.freeze(assignment);
}
/** Finds duplicate responsibility assignments with intersecting inclusive date ranges. */
export function findResponsibilityAssignmentConflicts(assignments) {
  if (!Array.isArray(assignments)) throw new TypeError("assignments must be an array");
  const normalized = assignments.map(normalizeResponsibilityAssignment);
  const ids = new Set();
  for (const item of normalized) {
    if (ids.has(item.assignmentId)) throw new RangeError("duplicate assignmentId: " + item.assignmentId);
    ids.add(item.assignmentId);
  }
  const conflicts = [];
  for (let left = 0; left < normalized.length; left += 1) {
    for (let right = left + 1; right < normalized.length; right += 1) {
      const a = normalized[left], b = normalized[right];
      if (a.staffId !== b.staffId || a.organizationUnitId !== b.organizationUnitId || a.responsibilityKey !== b.responsibilityKey) continue;
      const start = a.effectiveFrom > b.effectiveFrom ? a.effectiveFrom : b.effectiveFrom;
      const aEnd = a.effectiveTo ?? "9999-12-31", bEnd = b.effectiveTo ?? "9999-12-31";
      const end = aEnd < bEnd ? aEnd : bEnd;
      if (start <= end) conflicts.push(Object.freeze({
        assignmentIds: Object.freeze([a.assignmentId, b.assignmentId].sort()),
        staffId: a.staffId, organizationUnitId: a.organizationUnitId,
        responsibilityKey: a.responsibilityKey, overlapFrom: start,
        overlapTo: end === "9999-12-31" ? null : end,
      }));
    }
  }
  return Object.freeze(conflicts.sort((a, b) => a.assignmentIds[0].localeCompare(b.assignmentIds[0]) || a.assignmentIds[1].localeCompare(b.assignmentIds[1])));
}
