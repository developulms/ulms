const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:@/-]{0,127}$/;
const WEEKDAYS = new Set([1, 2, 3, 4, 5, 6, 7]);

function invalid(field, message) {
  throw new TypeError(field + " " + message);
}

function strictRecord(value, allowed, required, field) {
  if (typeof value !== "object" || value === null || Array.isArray(value)) invalid(field, "must be a plain object.");
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) invalid(field, "must be a plain object.");
  const keys = Reflect.ownKeys(value);
  for (const key of keys) {
    if (typeof key !== "string" || !allowed.includes(key)) invalid(field, "contains unsupported fields.");
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor || !("value" in descriptor)) invalid(field, "cannot contain accessor properties.");
  }
  for (const key of required) {
    if (!Object.prototype.hasOwnProperty.call(value, key)) invalid(field + "." + key, "is required.");
  }
  return value;
}

function identifier(value, field) {
  if (typeof value !== "string" || !IDENTIFIER.test(value) || value.trim() !== value) {
    invalid(field, "must be a valid identifier.");
  }
  return value;
}

function requiredText(value, field, max = 160) {
  if (typeof value !== "string" || value.length === 0 || value.trim() !== value || value.length > max) {
    invalid(field, "must be a non-empty trimmed string (max " + max + ").");
  }
  return value;
}

function dateOnly(value, field) {
  if (typeof value !== "string" || !DATE_ONLY.test(value)) invalid(field, "must use YYYY-MM-DD.");
  const parsed = new Date(value + "T00:00:00.000Z");
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
    throw new RangeError(field + " must be a valid calendar date.");
  }
  return value;
}

function optionalDate(value, field) {
  return value == null ? null : dateOnly(value, field);
}

function validTimeZone(value) {
  if (typeof value !== "string" || value.length === 0 || value.length > 80 || value.trim() !== value) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value }).format(new Date(0));
    return true;
  } catch {
    return false;
  }
}

function overlapsInclusive(aStart, aEnd, bStart, bEnd) {
  return aStart <= bEnd && bStart <= aEnd;
}

/**
 * Normalizes an effective-dated staff assignment and recurring weekly availability.
 * The trusted tenant identifier is injected by the service boundary, never by the client.
 * Weekly times are local to the validated IANA timezone and use half-open minute intervals.
 */
export function normalizeStaffAssignment(input, trustedTenantId) {
  const tenantId = identifier(trustedTenantId, "trustedTenantId");
  const source = strictRecord(
    input,
    ["assignmentId", "staffId", "organizationUnitId", "assignmentType", "title", "effectiveFrom", "effectiveTo", "timeZone", "weeklyAvailability"],
    ["assignmentId", "staffId", "organizationUnitId", "assignmentType", "title", "effectiveFrom", "effectiveTo", "timeZone", "weeklyAvailability"],
    "assignment"
  );
  const effectiveFrom = dateOnly(source.effectiveFrom, "effectiveFrom");
  const effectiveTo = optionalDate(source.effectiveTo, "effectiveTo");
  if (effectiveTo !== null && effectiveTo < effectiveFrom) throw new RangeError("effectiveTo must not precede effectiveFrom");
  if (!validTimeZone(source.timeZone)) invalid("timeZone", "must be a valid IANA timezone.");
  const availability = source.weeklyAvailability;
  if (!Array.isArray(availability) || availability.length > 100) invalid("weeklyAvailability", "must be an array with at most 100 slots.");

  const slots = availability.map((value, index) => {
    const slot = strictRecord(value, ["weekday", "startMinute", "endMinute"], ["weekday", "startMinute", "endMinute"], "weeklyAvailability[" + index + "]");
    if (!WEEKDAYS.has(slot.weekday)) throw new RangeError("weekday must be an ISO weekday from 1 to 7");
    if (!Number.isInteger(slot.startMinute) || !Number.isInteger(slot.endMinute) ||
        slot.startMinute < 0 || slot.endMinute > 1440 || slot.startMinute >= slot.endMinute) {
      throw new RangeError("availability times must be integer minutes in a non-empty interval within the day");
    }
    return Object.freeze({ weekday: slot.weekday, startMinute: slot.startMinute, endMinute: slot.endMinute });
  }).sort((a, b) => a.weekday - b.weekday || a.startMinute - b.startMinute || a.endMinute - b.endMinute);

  for (let index = 1; index < slots.length; index += 1) {
    const previous = slots[index - 1];
    const current = slots[index];
    if (previous.weekday === current.weekday && previous.endMinute > current.startMinute) {
      throw new RangeError("weekly availability slots must not overlap");
    }
  }

  return Object.freeze({
    tenantId,
    assignmentId: identifier(source.assignmentId, "assignmentId"),
    staffId: identifier(source.staffId, "staffId"),
    organizationUnitId: identifier(source.organizationUnitId, "organizationUnitId"),
    assignmentType: requiredText(source.assignmentType, "assignmentType", 80),
    title: requiredText(source.title, "title", 120),
    effectiveFrom,
    effectiveTo,
    timeZone: source.timeZone,
    weeklyAvailability: Object.freeze(slots)
  });
}

/** Reports inclusive effective-date conflicts without choosing a winner or mutating assignments. */
export function findStaffAssignmentConflicts(assignments, trustedTenantId) {
  if (!Array.isArray(assignments) || assignments.length > 500) invalid("assignments", "must be an array with at most 500 entries.");
  const normalized = assignments.map(value => normalizeStaffAssignment(value, trustedTenantId));
  const conflicts = [];
  for (let leftIndex = 0; leftIndex < normalized.length; leftIndex += 1) {
    for (let rightIndex = leftIndex + 1; rightIndex < normalized.length; rightIndex += 1) {
      const left = normalized[leftIndex];
      const right = normalized[rightIndex];
      if (left.assignmentId === right.assignmentId) {
        conflicts.push(Object.freeze({ kind: "duplicate_assignment", tenantId: left.tenantId, assignmentIds: Object.freeze([left.assignmentId, right.assignmentId]) }));
        continue;
      }
      if (left.staffId !== right.staffId || left.organizationUnitId !== right.organizationUnitId) continue;
      const leftEnd = left.effectiveTo ?? "9999-12-31";
      const rightEnd = right.effectiveTo ?? "9999-12-31";
      if (overlapsInclusive(left.effectiveFrom, leftEnd, right.effectiveFrom, rightEnd)) {
        conflicts.push(Object.freeze({
          kind: "effective_date_overlap",
          tenantId: left.tenantId,
          staffId: left.staffId,
          organizationUnitId: left.organizationUnitId,
          assignmentIds: Object.freeze([left.assignmentId, right.assignmentId]),
          overlapFrom: left.effectiveFrom > right.effectiveFrom ? left.effectiveFrom : right.effectiveFrom,
          overlapTo: leftEnd < rightEnd ? leftEnd : rightEnd
        }));
      }
    }
  }
  return Object.freeze(conflicts);
}
