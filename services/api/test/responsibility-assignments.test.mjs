import test from "node:test";
import assert from "node:assert/strict";
import { normalizeResponsibilityAssignment, findResponsibilityAssignmentConflicts } from "../src/people/responsibility-assignments.mjs";
const assignment = (overrides = {}) => ({ assignmentId:"a-1", staffId:"staff-1", organizationUnitId:"dept-1", responsibilityKey:"course.coordinator", effectiveFrom:"2026-09-01", effectiveTo:"2026-12-31", ...overrides });
test("normalizes and freezes a valid assignment", () => { const result=normalizeResponsibilityAssignment(assignment()); assert.equal(result.effectiveTo,"2026-12-31"); assert.equal(Object.isFrozen(result),true); });
test("detects inclusive overlaps and exact intersection", () => { const c=findResponsibilityAssignmentConflicts([assignment(),assignment({assignmentId:"a-2",effectiveFrom:"2026-12-31",effectiveTo:"2027-03-31"})]); assert.equal(c.length,1); assert.deepEqual(c[0].assignmentIds,["a-1","a-2"]); assert.equal(c[0].overlapFrom,"2026-12-31"); assert.equal(c[0].overlapTo,"2026-12-31"); });
test("permits adjacent dates and detects open-ended overlap", () => { assert.equal(findResponsibilityAssignmentConflicts([assignment({effectiveTo:"2026-12-30"}),assignment({assignmentId:"a-2",effectiveFrom:"2026-12-31",effectiveTo:null})]).length,0); assert.equal(findResponsibilityAssignmentConflicts([assignment({effectiveTo:null}),assignment({assignmentId:"a-2",effectiveFrom:"2027-01-01",effectiveTo:null})]).length,1); });
test("keeps different staff, units and responsibilities independent", () => { assert.equal(findResponsibilityAssignmentConflicts([assignment(),assignment({assignmentId:"a-2",staffId:"staff-2"}),assignment({assignmentId:"a-3",organizationUnitId:"dept-2"}),assignment({assignmentId:"a-4",responsibilityKey:"exam.moderator"})]).length,0); });
test("rejects invalid dates, reversed ranges, unstable keys and duplicate IDs", () => { assert.throws(()=>normalizeResponsibilityAssignment(assignment({effectiveFrom:"2026-02-30"}))); assert.throws(()=>normalizeResponsibilityAssignment(assignment({effectiveTo:"2026-08-31"}))); assert.throws(()=>normalizeResponsibilityAssignment(assignment({responsibilityKey:"Course Coordinator"}))); assert.throws(()=>findResponsibilityAssignmentConflicts([assignment(),assignment()]),/duplicate assignmentId/); });
test("returns deterministic results independent of input order", () => { const a=assignment({assignmentId:"z"}), b=assignment({assignmentId:"b"}); assert.deepEqual(findResponsibilityAssignmentConflicts([a,b]),findResponsibilityAssignmentConflicts([b,a])); });

test("rejects unknown, symbol, hidden and accessor-backed assignment fields without invoking getters", () => {
  let invoked = false;
  const accessor = assignment();
  Object.defineProperty(accessor, "staffId", { enumerable: true, get() { invoked = true; return "staff-1"; } });
  assert.throws(() => normalizeResponsibilityAssignment(accessor), /accessor/);
  assert.equal(invoked, false);
  assert.throws(() => normalizeResponsibilityAssignment({ ...assignment(), tenantId: "tenant-a" }), /unsupported fields/);
  assert.throws(() => normalizeResponsibilityAssignment({ ...assignment(), [Symbol("hidden")]: "value" }), /unsupported fields/);
  const hidden = assignment();
  Object.defineProperty(hidden, "tenantId", { value: "tenant-a", enumerable: false });
  assert.throws(() => normalizeResponsibilityAssignment(hidden), /unsupported fields/);
  assert.throws(() => normalizeResponsibilityAssignment(Object.assign(Object.create({ tenantId: "tenant-a" }), assignment())), /plain object/);
});

test("conflict analysis rejects sparse and accessor-backed collections", () => {
  const sparse = [assignment()];
  sparse.length = 2;
  assert.throws(() => findResponsibilityAssignmentConflicts(sparse), /dense/);
  const values = [assignment()];
  Object.defineProperty(values, "1", { enumerable: true, get() { throw new Error("must not run"); } });
  values.length = 2;
  assert.throws(() => findResponsibilityAssignmentConflicts(values), /accessor/);
  assert.throws(() => findResponsibilityAssignmentConflicts(Array(1001).fill(assignment())), /bounded/);
});
