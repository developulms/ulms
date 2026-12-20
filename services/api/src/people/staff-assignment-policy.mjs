const DATE_ONLY = /^\\d{4}-\\d{2}-\\d{2}$/;
const WEEKDAYS = new Set([1, 2, 3, 4, 5, 6, 7]);

function requiredText(value, field, max = 160) {
  if (typeof value !== "string" || value.length === 0 || value.trim() !== value || value.length > max) {
    throw new TypeError(field + " must be a non-empty trimmed string (max " + max + ")");
  }
  return value;
}

function dateOnly(value, field) {
  if (typeof value !== "string" || !DATE_ONLY.test(value)) throw new TypeError(field + " must use YYYY-MM-DD");
  const parsed = new Date(value + "T00:00:00.000Z");
  if (Number.isNaN(parsed.valueOf()) || parsed.toISOString().slice(0, 10) !== value) {
    throw new RangeError(field + " must be a valid calendar date");
  }
  return value;
}

function optionalDate(value, field) {
  return value == null ? null : dateOnly(value, field);
}

function overlaps(aStart, aEnd, bStart, bEnd) {
  return aStart < bEnd && bStart < aEnd;
}

/**
 * Normalizes a staff assignment and recurring weekly availability.
 * This is a pure domain policy: callers must bind staff, tenant and organization
 * references to trusted server context before persistence or authorization.
 */
export function normalizeStaffAssignment(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new TypeError("assignment must be an object");
  const effectiveFrom = dateOnly(input.effectiveFrom, "effectiveFrom");
  const effectiveTo = optionalDate(input.effectiveTo, "effectiveTo");
  if (effectiveTo !== null && effectiveTo < effectiveFrom) throw new RangeError("effectiveTo must not precede effectiveFrom");

  const availability = input.weeklyAvailability ?? [];
  if (!Array.isArray(availability)) throw new TypeError("weeklyAvailability must be an array");
  const slots = availability.map((slot, index) => {
    if (!slot || typeof slot !== "object" || Array.isArray(slot)) throw new TypeError("weeklyAvailability[" + index + "] must be an object");
    if (!WEEKDAYS.has(slot.weekday)) throw new RangeError("weekday must be an ISO weekday from 1 to 7");
    if (!Number.isInteger(slot.startMinute) || !Number.isInteger(slot.endMinute) ||
        slot.startMinute < 0 || slot.endMinute > 1440 || slot.startMinute >= slot.endMinute) {
      throw new RangeError("availability times must be integer minutes in a non-empty interval within the day");
    }
    return Object.freeze({ weekday: slot.weekday, startMinute: slot.startMinute, endMinute: slot.endMinute });
  }).sort((a, b) => a.weekday - b.weekday || a.startMinute - b.startMinute || a.endMinute - b.endMinute);

  for (let i = 1; i < slots.length; i += 1) {
    const previous = slots[i - 1];
    const current = slots[i];
    if (previous.weekday === current.weekday && overlaps(previous.startMinute, previous.endMinute, current.startMinute, current.endMinute)) {
      throw new RangeError("weekly availability slots must not overlap");
    }
  }

  return Object.freeze({
    assignmentId: requiredText(input.assignmentId, "assignmentId"),
    staffId: requiredText(input.staffId, "staffId"),
    organizationUnitId: requiredText(input.organizationUnitId, "organizationUnitId"),
    assignmentType: requiredText(input.assignmentType, "assignmentType", 80),
    title: requiredText(input.title, "title", 120),
    effectiveFrom,
    effectiveTo,
    weeklyAvailability: Object.freeze(slots),
  });
}

/**
 * Rejects overlapping assignments for the same staff member and organization.
 * Adjacent date ranges are allowed; date ranges are inclusive.
 */
export function findStaffAssignmentConflicts(assignments) {
  if (!Array.isArray(assignments)) throw new TypeError("assignments must be an array");
  const normalized = assignments.map(normalizeStaffAssignment);
  const conflicts = [];
  for (let i = 0; i < normalized.length; i += 1) {
    for (let j = i + 1; j < normalized.length; j += 1) {
      const left = normalized[i];
      const right = normalized[j];
      if (left.staffId !== right.staffId || left.organizationUnitId !== right.organizationUnitId) continue;
      if (left.assignmentId === right.assignmentId) {
        conflicts.push(Object.freeze({ kind: "duplicate_assignment", assignmentIds: Object.freeze([left.assignmentId, right.assignmentId]) }));
        continue;
      }
      const leftEnd = left.effectiveTo ?? "9999-12-31";
      const rightEnd = right.effectiveTo ?? "9999-12-31";
      if (overlaps(left.effectiveFrom, leftEnd + "\\u0000", right.effectiveFrom, rightEnd + "\\u0000")) {
        conflicts.push(Object.freeze({
          kind: "effective_date_overlap",
          staffId: left.staffId,
          organizationUnitId: left.organizationUnitId,
          assignmentIds: Object.freeze([left.assignmentId, right.assignmentId]),
          overlapFrom: left.effectiveFrom > right.effectiveFrom ? left.effectiveFrom : right.effectiveFrom,
          overlapTo: leftEnd < rightEnd ? leftEnd : rightEnd,
        }));
      }
    }
  }
  return Object.freeze(conflicts);
}
