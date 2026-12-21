const test = require("node:test");
const assert = require("node:assert/strict");
const { detectWeeklyScheduleConflicts } = require("../dist/academic/weekly-schedule-conflicts");

const slot = (id, overrides = {}) => ({
  id, termId: "term-2026", dayOfWeek: 1, startMinute: 540, endMinute: 600,
  staffIds: [], cohortIds: [], ...overrides
});

test("detects room, staff and cohort collisions with exact overlap windows", () => {
  const conflicts = detectWeeklyScheduleConflicts([
    slot("a", { roomId: "room-1", staffIds: ["staff-1"], cohortIds: ["cohort-1"] }),
    slot("b", { startMinute: 570, endMinute: 630, roomId: "room-1", staffIds: ["staff-1"], cohortIds: ["cohort-1"] })
  ]);
  assert.equal(conflicts.length, 1);
  assert.deepEqual(conflicts[0], {
    firstSlotId: "a", secondSlotId: "b", termId: "term-2026", dayOfWeek: 1,
    startMinute: 570, endMinute: 600,
    resources: [
      { type: "cohort", id: "cohort-1" },
      { type: "room", id: "room-1" },
      { type: "staff", id: "staff-1" }
    ]
  });
});

test("allows back-to-back intervals, unrelated resources, different days and different terms", () => {
  const conflicts = detectWeeklyScheduleConflicts([
    slot("a", { roomId: "r1" }),
    slot("b", { startMinute: 600, endMinute: 660, roomId: "r1" }),
    slot("c", { roomId: "r2" }),
    slot("d", { roomId: "r1", dayOfWeek: 2 }),
    slot("e", { roomId: "r1", termId: "term-2027" })
  ]);
  assert.deepEqual(conflicts, []);
});

test("detects only the resource that actually collides", () => {
  const conflicts = detectWeeklyScheduleConflicts([
    slot("a", { roomId: "r1", staffIds: ["s1"] }),
    slot("b", { roomId: "r2", staffIds: ["s1"] })
  ]);
  assert.deepEqual(conflicts[0].resources, [{ type: "staff", id: "s1" }]);
});

test("rejects malformed, duplicate and out-of-range schedule data", () => {
  assert.throws(() => detectWeeklyScheduleConflicts([slot("same"), slot("same")]), /identifiers must be unique/);
  assert.throws(() => detectWeeklyScheduleConflicts([slot("bad", { dayOfWeek: 0 })]), /ISO weekday/);
  assert.throws(() => detectWeeklyScheduleConflicts([slot("bad", { startMinute: 700, endMinute: 600 })]), /non-empty minute range/);
  assert.throws(() => detectWeeklyScheduleConflicts([slot("bad", { staffIds: ["s1", "s1"] })]), /duplicate identifiers/);
  assert.throws(() => detectWeeklyScheduleConflicts([slot("bad", { roomId: "bad id" })]), /valid identifier/);
});

test("returns deterministic results independent of input order", () => {
  const slots = [slot("z", { roomId: "r" }), slot("a", { roomId: "r", startMinute: 550 })];
  assert.deepEqual(detectWeeklyScheduleConflicts(slots), detectWeeklyScheduleConflicts([...slots].reverse()));
});
