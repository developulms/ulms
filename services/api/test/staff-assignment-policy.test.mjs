import test from "node:test";
import assert from "node:assert/strict";
import { normalizeStaffAssignment, findStaffAssignmentConflicts } from "../src/people/staff-assignment-policy.mjs";

const assignment = (overrides = {}) => ({
  assignmentId: "assignment-1",
  staffId: "staff-1",
  organizationUnitId: "department-1",
  assignmentType: "teaching",
  title: "Lecturer",
  effectiveFrom: "2026-01-01",
  effectiveTo: null,
  weeklyAvailability: [{ weekday: 1, startMinute: 540, endMinute: 720 }],
  ...overrides,
});

test("normalizes and freezes assignment and sorted availability", () => {
  const value = normalizeStaffAssignment(assignment({
    weeklyAvailability: [
      { weekday: 3, startMinute: 780, endMinute: 900 },
      { weekday: 1, startMinute: 540, endMinute: 720 },
    ],
  }));
  assert.equal(Object.isFrozen(value), true);
  assert.equal(Object.isFrozen(value.weeklyAvailability), true);
  assert.deepEqual(value.weeklyAvailability.map(slot => slot.weekday), [1, 3]);
});

test("rejects malformed identity, dates, weekdays and time intervals", () => {
  assert.throws(() => normalizeStaffAssignment(assignment({ staffId: " staff-1" })));
  assert.throws(() => normalizeStaffAssignment(assignment({ effectiveFrom: "2026-02-30" })));
  assert.throws(() => normalizeStaffAssignment(assignment({ effectiveFrom: "2026-02-01", effectiveTo: "2026-01-31" })));
  assert.throws(() => normalizeStaffAssignment(assignment({ weeklyAvailability: [{ weekday: 0, startMinute: 0, endMinute: 60 }] })));
  assert.throws(() => normalizeStaffAssignment(assignment({ weeklyAvailability: [{ weekday: 1, startMinute: 600, endMinute: 600 }] })));
});

test("rejects overlapping weekly availability but permits adjacent slots", () => {
  assert.throws(() => normalizeStaffAssignment(assignment({
    weeklyAvailability: [
      { weekday: 2, startMinute: 540, endMinute: 660 },
      { weekday: 2, startMinute: 600, endMinute: 720 },
    ],
  })), /must not overlap/);
  assert.equal(normalizeStaffAssignment(assignment({
    weeklyAvailability: [
      { weekday: 2, startMinute: 540, endMinute: 600 },
      { weekday: 2, startMinute: 600, endMinute: 720 },
    ],
  })).weeklyAvailability.length, 2);
});

test("detects inclusive effective-date overlaps for same staff and organization", () => {
  const conflicts = findStaffAssignmentConflicts([
    assignment({ assignmentId: "a", effectiveFrom: "2026-01-01", effectiveTo: "2026-06-30" }),
    assignment({ assignmentId: "b", effectiveFrom: "2026-06-01", effectiveTo: "2026-12-31" }),
  ]);
  assert.equal(conflicts.length, 1);
  assert.equal(conflicts[0].kind, "effective_date_overlap");
  assert.equal(conflicts[0].overlapFrom, "2026-06-01");
  assert.equal(conflicts[0].overlapTo, "2026-06-30");
});

test("does not report conflicts across staff or organization boundaries or adjacent dates", () => {
  const conflicts = findStaffAssignmentConflicts([
    assignment({ assignmentId: "a", effectiveFrom: "2026-01-01", effectiveTo: "2026-06-30" }),
    assignment({ assignmentId: "b", effectiveFrom: "2026-07-01", effectiveTo: "2026-12-31" }),
    assignment({ assignmentId: "c", staffId: "staff-2" }),
    assignment({ assignmentId: "d", organizationUnitId: "department-2" }),
  ]);
  assert.deepEqual(conflicts, []);
});
