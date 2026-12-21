const test = require("node:test");
const assert = require("node:assert/strict");
const {
  validateTimetableReference,
  validateTimetableSlots,
  validateExpectedUpdatedAt
} = require("../dist/academic/timetable.validation");

const slot = (id, overrides = {}) => ({
  id, dayOfWeek: 1, startMinute: 540, endMinute: 600,
  staffIds: [], cohortIds: [], ...overrides
});

test("validates calendar and term references", () => {
  assert.doesNotThrow(() => validateTimetableReference("calendar-2026", "SEM1"));
  assert.throws(() => validateTimetableReference("../calendar", "SEM1"), /calendarId/);
  assert.throws(() => validateTimetableReference("calendar-2026", "bad term"), /termCode/);
});

test("accepts valid slots and normalizes resource lists", () => {
  const slots = validateTimetableSlots([slot("slot-1", { roomId: "room-1", staffIds: ["staff-1"] })], "calendar-2026", "SEM1");
  assert.equal(slots.length, 1);
  assert.deepEqual(slots[0].staffIds, ["staff-1"]);
});

test("rejects empty, excessive, duplicate and malformed slots", () => {
  assert.throws(() => validateTimetableSlots([], "calendar-2026", "SEM1"), /between 1 and 2000/);
  assert.throws(() => validateTimetableSlots([slot("same"), slot("same")], "calendar-2026", "SEM1"), /identifiers must be unique/);
  assert.throws(() => validateTimetableSlots([slot("bad", { dayOfWeek: 8 })], "calendar-2026", "SEM1"), /ISO weekday/);
  assert.throws(() => validateTimetableSlots([slot("bad", { startMinute: 600, endMinute: 600 })], "calendar-2026", "SEM1"), /minute range/);
  assert.throws(() => validateTimetableSlots([slot("bad", { staffIds: ["staff-1", "staff-1"] })], "calendar-2026", "SEM1"), /duplicate identifiers/);
});

test("rejects overlapping room, staff and cohort assignments", () => {
  assert.throws(() => validateTimetableSlots([
    slot("first", { roomId: "room-1", staffIds: ["staff-1"], cohortIds: ["cohort-1"] }),
    slot("second", { startMinute: 570, endMinute: 630, roomId: "room-1", staffIds: ["staff-1"], cohortIds: ["cohort-1"] })
  ], "calendar-2026", "SEM1"), /resource collisions/);
});

test("accepts adjacent slots that do not overlap", () => {
  assert.doesNotThrow(() => validateTimetableSlots([
    slot("first", { roomId: "room-1" }),
    slot("second", { startMinute: 600, endMinute: 660, roomId: "room-1" })
  ], "calendar-2026", "SEM1"));
});

test("requires canonical optimistic concurrency timestamps", () => {
  assert.equal(validateExpectedUpdatedAt("2026-12-21T12:00:00.000Z").toISOString(), "2026-12-21T12:00:00.000Z");
  assert.throws(() => validateExpectedUpdatedAt("not-a-date"), /canonical ISO timestamp/);
  assert.throws(() => validateExpectedUpdatedAt("2026-12-21"), /canonical ISO timestamp/);
});
