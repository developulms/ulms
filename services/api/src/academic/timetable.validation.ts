import { BadRequestException } from "@nestjs/common";
import { detectWeeklyScheduleConflicts, WeeklyScheduleSlot } from "./weekly-schedule-conflicts";
import { TimetableSlotInput } from "./timetable.types";

const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;

function assertIdentifier(value: unknown, label: string): asserts value is string {
  if (typeof value !== "string" || !IDENTIFIER.test(value)) {
    throw new BadRequestException(label + " must be a valid identifier.");
  }
}

export function validateTimetableReference(calendarId: unknown, termCode: unknown): void {
  assertIdentifier(calendarId, "calendarId");
  if (typeof termCode !== "string" || !/^[A-Z0-9_-]{1,24}$/.test(termCode)) {
    throw new BadRequestException("termCode must contain 1–24 uppercase letters, numbers, underscores or hyphens.");
  }
}

export function validateTimetableSlots(slots: unknown, calendarId: string, termCode: string): TimetableSlotInput[] {
  if (!Array.isArray(slots) || slots.length < 1 || slots.length > 2000) {
    throw new BadRequestException("A timetable must contain between 1 and 2000 slots.");
  }
  const normalized: TimetableSlotInput[] = slots.map((slot: unknown) => {
    if (!slot || typeof slot !== "object" || Array.isArray(slot)) {
      throw new BadRequestException("Each timetable slot must be an object.");
    }
    const value = slot as Record<string, unknown>;
    assertIdentifier(value.id, "slot id");
    if (value.roomId !== undefined) assertIdentifier(value.roomId, "roomId");
    if (!Number.isInteger(value.dayOfWeek) || (value.dayOfWeek as number) < 1 || (value.dayOfWeek as number) > 7) {
      throw new BadRequestException("dayOfWeek must be an ISO weekday from 1 to 7.");
    }
    if (!Number.isInteger(value.startMinute) || !Number.isInteger(value.endMinute) ||
        (value.startMinute as number) < 0 || (value.endMinute as number) > 1440 ||
        (value.startMinute as number) >= (value.endMinute as number)) {
      throw new BadRequestException("Each timetable interval must be a non-empty minute range within the day.");
    }
    const resourceList = (entry: unknown, label: string): string[] => {
      if (!Array.isArray(entry) || entry.length > 100) {
        throw new BadRequestException(label + " must be an array of at most 100 identifiers.");
      }
      const seen = new Set<string>();
      for (const id of entry) {
        assertIdentifier(id, label + " entry");
        if (seen.has(id)) throw new BadRequestException(label + " must not contain duplicate identifiers.");
        seen.add(id);
      }
      return [...entry] as string[];
    };
    return {
      id: value.id as string,
      dayOfWeek: value.dayOfWeek as number,
      startMinute: value.startMinute as number,
      endMinute: value.endMinute as number,
      ...(value.roomId === undefined ? {} : { roomId: value.roomId as string }),
      staffIds: resourceList(value.staffIds, "staffIds"),
      cohortIds: resourceList(value.cohortIds, "cohortIds")
    };
  });
  const seen = new Set<string>();
  for (const slot of normalized) {
    if (seen.has(slot.id)) throw new BadRequestException("Timetable slot identifiers must be unique.");
    seen.add(slot.id);
  }
  const termId = calendarId + ":" + termCode;
  const conflicts: WeeklyScheduleSlot[] = normalized.map((slot) => ({ ...slot, termId }));
  try {
    const found = detectWeeklyScheduleConflicts(conflicts);
    if (found.length > 0) {
      throw new BadRequestException("Timetable contains resource collisions: " + found.map((item) =>
        item.firstSlotId + "/" + item.secondSlotId + " (" + item.resources.map((resource) => resource.type + ":" + resource.id).join(",") + ")"
      ).join("; "));
    }
  } catch (error) {
    if (error instanceof BadRequestException) throw error;
    throw new BadRequestException(error instanceof Error ? error.message : "Timetable slots are invalid.");
  }
  return normalized;
}

export function validateExpectedUpdatedAt(value: unknown): Date {
  if (typeof value !== "string") throw new BadRequestException("expectedUpdatedAt must be a canonical ISO timestamp.");
  const date = new Date(value);
  if (!Number.isFinite(date.getTime()) || date.toISOString() !== value) {
    throw new BadRequestException("expectedUpdatedAt must be a canonical ISO timestamp.");
  }
  return date;
}
