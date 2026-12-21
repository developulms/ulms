export type SchedulingResourceType = "room" | "staff" | "cohort";

export interface WeeklyScheduleSlot {
  readonly id: string;
  readonly termId: string;
  readonly dayOfWeek: number;
  readonly startMinute: number;
  readonly endMinute: number;
  readonly roomId?: string;
  readonly staffIds: readonly string[];
  readonly cohortIds: readonly string[];
}

export interface ScheduleConflict {
  readonly firstSlotId: string;
  readonly secondSlotId: string;
  readonly termId: string;
  readonly dayOfWeek: number;
  readonly startMinute: number;
  readonly endMinute: number;
  readonly resources: readonly {
    readonly type: SchedulingResourceType;
    readonly id: string;
  }[];
}

const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;

function assertIdentifier(value: unknown, label: string): asserts value is string {
  if (typeof value !== "string" || !IDENTIFIER.test(value)) {
    throw new Error(label + " must be a valid identifier.");
  }
}

function assertResourceList(value: unknown, label: string): asserts value is readonly string[] {
  if (!Array.isArray(value) || value.length > 100) throw new Error(label + " must be an array of at most 100 identifiers.");
  const seen = new Set<string>();
  for (const id of value) {
    assertIdentifier(id, label + " entry");
    if (seen.has(id)) throw new Error(label + " must not contain duplicate identifiers.");
    seen.add(id);
  }
}

function validateSlot(slot: WeeklyScheduleSlot): void {
  if (!slot || typeof slot !== "object" || Array.isArray(slot)) throw new Error("Schedule slot must be an object.");
  assertIdentifier(slot.id, "slot id");
  assertIdentifier(slot.termId, "term id");
  if (!Number.isInteger(slot.dayOfWeek) || slot.dayOfWeek < 1 || slot.dayOfWeek > 7) {
    throw new Error("dayOfWeek must be an ISO weekday from 1 to 7.");
  }
  if (!Number.isInteger(slot.startMinute) || !Number.isInteger(slot.endMinute) ||
      slot.startMinute < 0 || slot.endMinute > 1440 || slot.startMinute >= slot.endMinute) {
    throw new Error("Schedule interval must be a non-empty minute range within the day.");
  }
  if (slot.roomId !== undefined) assertIdentifier(slot.roomId, "room id");
  assertResourceList(slot.staffIds, "staffIds");
  assertResourceList(slot.cohortIds, "cohortIds");
}

function sharedResources(first: WeeklyScheduleSlot, second: WeeklyScheduleSlot): ScheduleConflict["resources"] {
  const resources: ScheduleConflict["resources"][number][] = [];
  if (first.roomId && first.roomId === second.roomId) resources.push({ type: "room", id: first.roomId });
  for (const id of first.staffIds) if (second.staffIds.includes(id)) resources.push({ type: "staff", id });
  for (const id of first.cohortIds) if (second.cohortIds.includes(id)) resources.push({ type: "cohort", id });
  return resources.sort((a, b) => a.type.localeCompare(b.type) || a.id.localeCompare(b.id));
}

/**
 * Finds overlapping weekly reservations that compete for a room, staff member,
 * or cohort. Intervals are half-open [startMinute, endMinute), so back-to-back
 * classes are valid. Only slots in the same academic term are compared.
 */
export function detectWeeklyScheduleConflicts(slots: readonly WeeklyScheduleSlot[]): ScheduleConflict[] {
  if (!Array.isArray(slots) || slots.length > 10000) throw new Error("Schedule must contain at most 10000 slots.");
  const ids = new Set<string>();
  for (const slot of slots) {
    validateSlot(slot);
    if (ids.has(slot.id)) throw new Error("Schedule slot identifiers must be unique.");
    ids.add(slot.id);
  }

  const ordered = [...slots].sort((a, b) =>
    a.termId.localeCompare(b.termId) || a.dayOfWeek - b.dayOfWeek ||
    a.startMinute - b.startMinute || a.endMinute - b.endMinute || a.id.localeCompare(b.id)
  );
  const conflicts: ScheduleConflict[] = [];
  for (let i = 0; i < ordered.length; i += 1) {
    const first = ordered[i];
    for (let j = i + 1; j < ordered.length; j += 1) {
      const second = ordered[j];
      if (second.termId !== first.termId || second.dayOfWeek !== first.dayOfWeek) {
        if (second.termId !== first.termId || second.dayOfWeek > first.dayOfWeek) break;
        continue;
      }
      if (second.startMinute >= first.endMinute) break;
      if (first.startMinute >= second.endMinute) continue;
      const resources = sharedResources(first, second);
      if (resources.length === 0) continue;
      conflicts.push({
        firstSlotId: first.id,
        secondSlotId: second.id,
        termId: first.termId,
        dayOfWeek: first.dayOfWeek,
        startMinute: Math.max(first.startMinute, second.startMinute),
        endMinute: Math.min(first.endMinute, second.endMinute),
        resources
      });
    }
  }
  return conflicts;
}
