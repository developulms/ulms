const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const RESPONSIBILITY_KEY = /^[a-z][a-z0-9._-]{1,79}$/;
function strictRecord(value, allowed, field) {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new TypeError(field + " must be a plain object");
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) throw new TypeError(field + " must be a plain object");
  for (const key of Reflect.ownKeys(value)) {
    if (typeof key !== "string" || !allowed.includes(key)) throw new TypeError(field + " contains unsupported fields");
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor || !("value" in descriptor) || descriptor.enumerable !== true) throw new TypeError(field + " cannot contain accessor or non-enumerable properties");
  }
  return value;
}
function strictArray(value, field, maximum) {
  if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype || value.length > maximum) throw new TypeError(field + " must be a bounded plain array");
  const values = [];
  for (let index = 0; index < value.length; index += 1) {
    const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
    if (!descriptor || !("value" in descriptor) || descriptor.enumerable !== true) throw new TypeError(field + " must be dense and cannot contain accessor entries");
    values.push(descriptor.value);
  }
  for (const key of Reflect.ownKeys(value)) {
    if (key === "length") continue;
    if (typeof key !== "string" || !/^(0|[1-9][0-9]*)$/.test(key) || Number(key) >= value.length) throw new TypeError(field + " contains unsupported array properties");
  }
  return values;
}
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
  const source = strictRecord(input, ["assignmentId","staffId","organizationUnitId","responsibilityKey","effectiveFrom","effectiveTo"], "assignment");
  const assignment = {
    assignmentId: requiredText(source.assignmentId, "assignmentId"),
    staffId: requiredText(source.staffId, "staffId"),
    organizationUnitId: requiredText(source.organizationUnitId, "organizationUnitId"),
    responsibilityKey: requiredText(source.responsibilityKey, "responsibilityKey"),
    effectiveFrom: dateOnly(source.effectiveFrom, "effectiveFrom"),
    effectiveTo: source.effectiveTo == null ? null : dateOnly(source.effectiveTo, "effectiveTo"),
  };
  if (!RESPONSIBILITY_KEY.test(assignment.responsibilityKey)) throw new TypeError("responsibilityKey must be a lowercase stable key");
  if (assignment.effectiveTo !== null && assignment.effectiveTo < assignment.effectiveFrom) throw new RangeError("effectiveTo must not precede effectiveFrom");
  return Object.freeze(assignment);
}
/** Finds duplicate responsibility assignments with intersecting inclusive date ranges. */
export function findResponsibilityAssignmentConflicts(assignments) {
  const entries = strictArray(assignments, "assignments", 500);
  const normalized = entries.map(normalizeResponsibilityAssignment);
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
