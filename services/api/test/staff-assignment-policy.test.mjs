import test from "node:test";
import assert from "node:assert/strict";
import { normalizeStaffAssignment, findStaffAssignmentConflicts } from "../src/people/staff-assignment-policy.mjs";

const tenantId = "tenant-university-01";
const assignment = (overrides = {}) => ({
  assignmentId: "assignment-1",
  staffId: "staff-1",
  organizationUnitId: "department-1",
  assignmentType: "teaching",
  title: "Lecturer",
  effectiveFrom: "2026-01-01",
  effectiveTo: null,
  timeZone: "Europe/Amsterdam",
  weeklyAvailability: [{ weekday: 1, startMinute: 540, endMinute: 720 }],
  ...overrides
});

test("normalizes and freezes trusted-tenant assignment and sorted availability", () => {
  const value = normalizeStaffAssignment(assignment({
    weeklyAvailability: [
      { weekday: 3, startMinute: 780, endMinute: 900 },
      { weekday: 1, startMinute: 540, endMinute: 720 }
    ]
  }), tenantId);
  assert.equal(value.tenantId, tenantId);
  assert.equal(Object.isFrozen(value), true);
  assert.equal(Object.isFrozen(value.weeklyAvailability), true);
  assert.deepEqual(value.weeklyAvailability.map(slot => slot.weekday), [1, 3]);
});

test("rejects malformed identity, dates, timezones, weekdays and time intervals", () => {
  assert.throws(() => normalizeStaffAssignment(assignment({ staffId: " staff-1" }), tenantId));
  assert.throws(() => normalizeStaffAssignment(assignment({ effectiveFrom: "2026-02-30" }), tenantId));
  assert.throws(() => normalizeStaffAssignment(assignment({ effectiveFrom: "2026-02-01", effectiveTo: "2026-01-31" }), tenantId));
  assert.throws(() => normalizeStaffAssignment(assignment({ timeZone: "Mars/Olympus" }), tenantId));
  assert.throws(() => normalizeStaffAssignment(assignment({ weeklyAvailability: [{ weekday: 0, startMinute: 0, endMinute: 60 }] }), tenantId));
  assert.throws(() => normalizeStaffAssignment(assignment({ weeklyAvailability: [{ weekday: 1, startMinute: 600, endMinute: 600 }] }), tenantId));
});

test("rejects overlapping weekly availability but permits adjacent half-open slots", () => {
  assert.throws(() => normalizeStaffAssignment(assignment({
    weeklyAvailability: [
      { weekday: 2, startMinute: 540, endMinute: 660 },
      { weekday: 2, startMinute: 600, endMinute: 720 }
    ]
  }), tenantId), /must not overlap/);
  assert.equal(normalizeStaffAssignment(assignment({
    weeklyAvailability: [
      { weekday: 2, startMinute: 540, endMinute: 600 },
      { weekday: 2, startMinute: 600, endMinute: 720 }
    ]
  }), tenantId).weeklyAvailability.length, 2);
});

test("detects inclusive effective-date overlaps for same staff and organization", () => {
  const conflicts = findStaffAssignmentConflicts([
    assignment({ assignmentId: "a", effectiveFrom: "2026-01-01", effectiveTo: "2026-06-30" }),
    assignment({ assignmentId: "b", effectiveFrom: "2026-06-30", effectiveTo: "2026-12-31" })
  ], tenantId);
  assert.equal(conflicts.length, 1);
  assert.equal(conflicts[0].tenantId, tenantId);
  assert.equal(conflicts[0].kind, "effective_date_overlap");
  assert.equal(conflicts[0].overlapFrom, "2026-06-30");
  assert.equal(conflicts[0].overlapTo, "2026-06-30");
});

test("does not report conflicts across staff or organization boundaries or adjacent date ranges", () => {
  const conflicts = findStaffAssignmentConflicts([
    assignment({ assignmentId: "a", effectiveFrom: "2026-01-01", effectiveTo: "2026-06-30" }),
    assignment({ assignmentId: "b", effectiveFrom: "2026-07-01", effectiveTo: "2026-12-31" }),
    assignment({ assignmentId: "c", staffId: "staff-2" }),
    assignment({ assignmentId: "d", organizationUnitId: "department-2" })
  ], tenantId);
  assert.deepEqual(conflicts, []);
});

test("rejects client-supplied tenant fields, unknown keys and accessors", () => {
  assert.throws(() => normalizeStaffAssignment({ ...assignment(), tenantId }, tenantId), /unsupported fields/);
  const accessor = assignment();
  Object.defineProperty(accessor, "staffId", { get: () => "staff-1", enumerable: true });
  assert.throws(() => normalizeStaffAssignment(accessor, tenantId), /accessor properties/);
  assert.throws(() => normalizeStaffAssignment(assignment(), "bad tenant"), /trustedTenantId/);
});

test("rejects duplicate assignment identifiers and oversized conflict scans", () => {
  const duplicate = findStaffAssignmentConflicts([
    assignment({ assignmentId: "same" }),
    assignment({ assignmentId: "same", staffId: "staff-2" })
  ], tenantId);
  assert.equal(duplicate[0].kind, "duplicate_assignment");
  assert.throws(() => findStaffAssignmentConflicts(Array.from({ length: 501 }, (_, i) => assignment({ assignmentId: "a-" + i })), tenantId), /at most 500/);
});
