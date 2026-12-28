const test = require("node:test");
const assert = require("node:assert/strict");
const { evaluateAttendanceRecording } = require("../dist/learning/attendance-policy");
const start = new Date("2026-09-01T09:00:00.000Z");
const end = new Date("2026-09-01T10:00:00.000Z");
const during = new Date("2026-09-01T09:30:00.000Z");
const after = new Date("2026-09-01T10:30:00.000Z");
const mark = ["attendance.mark"];
const correct = ["attendance.mark", "attendance.correct"];
const excuse = ["attendance.mark", "attendance.excuse"];
function input(overrides = {}) {
  return { sessionState: "open", sessionStartsAt: start, sessionEndsAt: end, now: during,
    requestedStatus: "present", actorPermissions: mark, ...overrides };
}
test("permits an authorized attendance mark during an open session", () => {
  assert.deepEqual(evaluateAttendanceRecording(input()), { allowed: true, action: "record", status: "present" });
});
test("rejects attendance marking without the explicit mark permission", () => {
  assert.deepEqual(evaluateAttendanceRecording(input({ actorPermissions: [] })), { allowed: false, code: "MARK_PERMISSION_REQUIRED" });
});
test("does not allow attendance to be recorded before the session starts", () => {
  assert.deepEqual(evaluateAttendanceRecording(input({ now: new Date(start.getTime() - 1) })), { allowed: false, code: "SESSION_NOT_STARTED" });
});
test("never allows attendance changes for a cancelled session", () => {
  assert.deepEqual(evaluateAttendanceRecording(input({ sessionState: "cancelled", now: after, actorPermissions: correct,
    reason: "Correcting a historical attendance record" })), { allowed: false, code: "SESSION_CANCELLED" });
});
test("requires correction permission and a reason for late backfill", () => {
  assert.deepEqual(evaluateAttendanceRecording(input({ now: after })), { allowed: false, code: "CORRECTION_PERMISSION_REQUIRED" });
  assert.deepEqual(evaluateAttendanceRecording(input({ now: after, actorPermissions: correct,
    reason: "Instructor verified the paper attendance sheet" })), { allowed: true, action: "correct", status: "present" });
});
test("requires correction permission, reason and matching revision for a changed record", () => {
  const base = { existingStatus: "absent", expectedRevision: 4, actualRevision: 4,
    reason: "Corrected against the signed class register", actorPermissions: correct };
  assert.deepEqual(evaluateAttendanceRecording(input(base)), { allowed: true, action: "correct", status: "present" });
  assert.deepEqual(evaluateAttendanceRecording(input({ ...base, actualRevision: 5 })), { allowed: false, code: "REVISION_CONFLICT" });
});
test("treats a repeated identical status as an idempotent no-op", () => {
  assert.deepEqual(evaluateAttendanceRecording(input({ existingStatus: "present", actorPermissions: mark })),
    { allowed: true, action: "unchanged", status: "present" });
});
test("requires the separate excuse permission for excused attendance", () => {
  assert.deepEqual(evaluateAttendanceRecording(input({ requestedStatus: "excused", actorPermissions: mark })),
    { allowed: false, code: "EXCUSE_PERMISSION_REQUIRED" });
  assert.deepEqual(evaluateAttendanceRecording(input({ requestedStatus: "excused", actorPermissions: excuse })),
    { allowed: true, action: "record", status: "excused" });
});
test("rejects malformed dates, session ranges, statuses and permission arrays", () => {
  const invalid = [input({ sessionEndsAt: start }), input({ sessionStartsAt: "not-a-date" }),
    input({ requestedStatus: "unknown" }), input({ actorPermissions: [" attendance.mark"] })];
  for (const candidate of invalid) assert.deepEqual(evaluateAttendanceRecording(candidate), { allowed: false, code: "INVALID_INPUT" });
});
test("requires a bounded non-empty reason for corrections", () => {
  for (const reason of ["", "short", "x".repeat(501)]) {
    assert.deepEqual(evaluateAttendanceRecording(input({ now: after, actorPermissions: correct, reason })),
      { allowed: false, code: "CORRECTION_REASON_REQUIRED" });
  }
});

test("rejects marking while a session remains scheduled even after its start instant", () => {
  assert.deepEqual(evaluateAttendanceRecording(input({ sessionState: "scheduled" })), {
    allowed: false, code: "SESSION_NOT_OPEN"
  });
});

test("rejects corrections with missing or malformed optimistic revisions", () => {
  const base = {
    existingStatus: "absent",
    reason: "Corrected against the signed class register",
    actorPermissions: correct
  };
  assert.deepEqual(evaluateAttendanceRecording(input(base)), {
    allowed: false, code: "INVALID_INPUT"
  });
  assert.deepEqual(evaluateAttendanceRecording(input({ ...base, expectedRevision: -1, actualRevision: 0 })), {
    allowed: false, code: "INVALID_INPUT"
  });
  assert.deepEqual(evaluateAttendanceRecording(input({ ...base, expectedRevision: 1.5, actualRevision: 1.5 })), {
    allowed: false, code: "INVALID_INPUT"
  });
});

test("requires an explicit correction reason when replacing an existing attendance status", () => {
  assert.deepEqual(evaluateAttendanceRecording(input({
    existingStatus: "absent",
    expectedRevision: 1,
    actualRevision: 1,
    actorPermissions: correct
  })), { allowed: false, code: "CORRECTION_REASON_REQUIRED" });
});


test("rejects Proxy-backed attendance commands before invoking reflection traps", () => {
  const { types } = require("node:util");
  let invoked = false;
  const hostile = new Proxy(input(), {
    getPrototypeOf() { invoked = true; throw new Error("prototype trap"); },
    ownKeys() { invoked = true; throw new Error("keys trap"); }
  });
  assert.equal(types.isProxy(hostile), true);
  assert.deepEqual(evaluateAttendanceRecording(hostile), { allowed: false, code: "INVALID_INPUT" });
  assert.equal(invoked, false);
});

test("rejects accessors, symbols, hidden fields and unsupported prototypes without invoking getters", () => {
  let invoked = false;
  const accessor = input();
  Object.defineProperty(accessor, "requestedStatus", {
    enumerable: true, get() { invoked = true; return "present"; }
  });
  assert.deepEqual(evaluateAttendanceRecording(accessor), { allowed: false, code: "INVALID_INPUT" });
  const symbol = input();
  symbol[Symbol("unexpected")] = true;
  assert.deepEqual(evaluateAttendanceRecording(symbol), { allowed: false, code: "INVALID_INPUT" });
  const hidden = input();
  Object.defineProperty(hidden, "hidden", { enumerable: false, value: true });
  assert.deepEqual(evaluateAttendanceRecording(hidden), { allowed: false, code: "INVALID_INPUT" });
  const inherited = Object.assign(Object.create({ tenantId: "other-tenant" }), input());
  assert.deepEqual(evaluateAttendanceRecording(inherited), { allowed: false, code: "INVALID_INPUT" });
  assert.equal(invoked, false);
});

test("rejects Proxy-backed, sparse, oversized and accessor permission arrays", () => {
  let invoked = false;
  const proxyPermissions = new Proxy(["attendance.mark"], { getPrototypeOf() { invoked = true; throw new Error("trap"); } });
  assert.deepEqual(evaluateAttendanceRecording(input({ actorPermissions: proxyPermissions })), { allowed: false, code: "INVALID_INPUT" });
  const sparse = [];
  sparse.length = 1;
  assert.deepEqual(evaluateAttendanceRecording(input({ actorPermissions: sparse })), { allowed: false, code: "INVALID_INPUT" });
  const oversized = Array(129).fill("attendance.mark");
  assert.deepEqual(evaluateAttendanceRecording(input({ actorPermissions: oversized })), { allowed: false, code: "INVALID_INPUT" });
  const accessor = ["attendance.mark"];
  Object.defineProperty(accessor, "0", { enumerable: true, get() { invoked = true; return "attendance.mark"; } });
  assert.deepEqual(evaluateAttendanceRecording(input({ actorPermissions: accessor })), { allowed: false, code: "INVALID_INPUT" });
  assert.equal(invoked, false);
});

test("rejects proxied and invalid Date values without throwing", () => {
  const proxiedDate = new Proxy(start, { getPrototypeOf() { throw new Error("date proxy trap"); } });
  assert.deepEqual(evaluateAttendanceRecording(input({ now: proxiedDate })), { allowed: false, code: "INVALID_INPUT" });
  assert.deepEqual(evaluateAttendanceRecording(input({ now: new Date(Number.NaN) })), { allowed: false, code: "INVALID_INPUT" });
});

test("rejects unknown optional values and freezes every decision", () => {
  assert.deepEqual(evaluateAttendanceRecording(input({ reason: 42 })), { allowed: false, code: "INVALID_INPUT" });
  const decision = evaluateAttendanceRecording(input());
  assert.equal(Object.isFrozen(decision), true);
});


test("rejects revoked Proxy permission arrays without throwing", () => {
  const { proxy, revoke } = Proxy.revocable(["attendance.mark"], {});
  revoke();
  assert.deepEqual(evaluateAttendanceRecording(input({ actorPermissions: proxy })), {
    allowed: false, code: "INVALID_INPUT"
  });
});
