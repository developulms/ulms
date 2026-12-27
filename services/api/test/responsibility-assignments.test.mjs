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

test("rejects accessors without invoking them and rejects unknown or inherited fields", () => {
  let invoked = false;
  const accessor = assignment();
  Object.defineProperty(accessor, "staffId", { enumerable: true, get() { invoked = true; return "staff-1"; } });
  assert.throws(() => normalizeResponsibilityAssignment(accessor), /accessor/);
  assert.equal(invoked, false);
  assert.throws(() => normalizeResponsibilityAssignment({ ...assignment(), tenantId: "tenant-a" }), /unsupported fields/);
  assert.throws(() => normalizeResponsibilityAssignment(Object.assign(Object.create({ tenantId: "tenant-a" }), assignment())), /plain object/);
  const symbolRecord = { ...assignment(), [Symbol("hidden")]: "value" };
  assert.throws(() => normalizeResponsibilityAssignment(symbolRecord), /unsupported fields/);
});

test("bounds and validates conflict arrays as dense ordinary data arrays", () => {
  const sparse = [assignment()]; sparse.length = 2;
  assert.throws(() => findResponsibilityAssignmentConflicts(sparse), /dense/);
  const extra = [assignment()]; extra.metadata = "hidden";
  assert.throws(() => findResponsibilityAssignmentConflicts(extra), /unsupported array properties/);
  assert.throws(() => findResponsibilityAssignmentConflicts(Array.from({ length: 501 }, (_, index) => assignment({ assignmentId: "a-" + index }))), /bounded plain array/);
  let invoked = false;
  const accessorArray = [assignment()];
  Object.defineProperty(accessorArray, "0", { enumerable: true, get() { invoked = true; return assignment(); } });
  assert.throws(() => findResponsibilityAssignmentConflicts(accessorArray), /accessor/);
  assert.equal(invoked, false);
});


test("snapshots responsibility records without invoking proxy get traps", () => {
  const source = assignment();
  const proxied = new Proxy(source, {
    get() { throw new Error("record get trap must not run"); }
  });
  const result = normalizeResponsibilityAssignment(proxied);
  assert.equal(result.staffId, "staff-1");
  assert.equal(Object.getPrototypeOf(result), Object.prototype);
});

test("snapshots assignment arrays and does not retain caller-owned values", () => {
  const source = assignment();
  const values = [source];
  const proxied = new Proxy(values, {
    get() { throw new Error("array get trap must not run"); }
  });
  const conflicts = findResponsibilityAssignmentConflicts(proxied);
  source.staffId = "mutated";
  values.push(assignment({ assignmentId: "a-2" }));
  assert.deepEqual(conflicts, []);
});

test("fails closed on hostile proxy reflection for records and arrays", () => {
  const base = assignment();
  const badPrototype = new Proxy(base, {
    getPrototypeOf() { throw new Error("prototype trap"); }
  });
  assert.throws(() => normalizeResponsibilityAssignment(badPrototype), /non-proxy object/);

  const badKeys = new Proxy(base, {
    ownKeys() { throw new Error("ownKeys trap"); }
  });
  assert.throws(() => normalizeResponsibilityAssignment(badKeys), /non-proxy object/);

  const badDescriptor = new Proxy(base, {
    getOwnPropertyDescriptor() { throw new Error("descriptor trap"); }
  });
  assert.throws(() => normalizeResponsibilityAssignment(badDescriptor), /non-proxy object/);

  const badArray = new Proxy([assignment()], {
    ownKeys() { throw new Error("array ownKeys trap"); }
  });
  assert.throws(() => findResponsibilityAssignmentConflicts(badArray), /non-proxy plain array/);
});


test("fails closed on revoked proxy records and arrays", () => {
  const record = Proxy.revocable(assignment(), {});
  record.revoke();
  assert.throws(() => normalizeResponsibilityAssignment(record.proxy), /non-proxy object/);

  const values = Proxy.revocable([assignment()], {});
  values.revoke();
  assert.throws(() => findResponsibilityAssignmentConflicts(values.proxy), /non-proxy plain array/);
});


test("rejects proxy-backed responsibility records and arrays before executing reflection traps",()=>{
 let trapCalls=0;
 const hostileRecords=[
  new Proxy(assignment(),{getPrototypeOf(){trapCalls+=1;throw new Error("prototype trap");}}),
  new Proxy(assignment(),{ownKeys(){trapCalls+=1;throw new Error("ownKeys trap");}}),
  new Proxy(assignment(),{getOwnPropertyDescriptor(){trapCalls+=1;throw new Error("descriptor trap");}})
 ];
 for(const value of hostileRecords){
  assert.throws(()=>normalizeResponsibilityAssignment(value),/non-proxy object/);
  assert.equal(trapCalls,0);
 }
 const hostileArray=new Proxy([assignment()],{ownKeys(){trapCalls+=1;throw new Error("array keys trap");}});
 assert.throws(()=>findResponsibilityAssignmentConflicts(hostileArray),/non-proxy plain array/);
 assert.equal(trapCalls,0);
});
