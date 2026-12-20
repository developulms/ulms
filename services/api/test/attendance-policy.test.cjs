const test = require("node:test");
const assert = require("node:assert/strict");
const { evaluateAttendanceRecording } = require("../dist/learning/attendance-policy");
const start = new Date("2026-09-01T09:00:00Z");
const end = new Date("2026-09-01T10:00:00Z");
const during = new Date("2026-09-01T09:30:00Z");
const after = new Date("2026-09-01T10:30:00Z");
const mark = ["attendance.mark"];
const correct = ["attendance.mark", "attendance.correct"];
const excuse = ["attendance.mark", "attendance.excuse"];
const base = (overrides = {}) => ({ sessionState: "open", sessionStartsAt: start, sessionEndsAt: end,
  now: during, requestedStatus: "present", actorPermissions: mark, ...overrides });
test("allows a permitted mark during an open session", () => assert.deepEqual(evaluateAttendanceRecording(base()),
  { allowed: true, action: "record", status: "present" }));
test("requires explicit mark permission", () => assert.deepEqual(evaluateAttendanceRecording(base({ actorPermissions: [] })),
  { allowed: false, code: "MARK_PERMISSION_REQUIRED" }));
test("rejects marks before the session starts", () => assert.deepEqual(evaluateAttendanceRecording(base({ now: new Date(start.getTime()-1) })),
  { allowed: false, code: "SESSION_NOT_STARTED" }));
test("rejects cancelled sessions", () => assert.deepEqual(evaluateAttendanceRecording(base({ sessionState: "cancelled",
  actorPermissions: correct, reason: "Historical correction verified" })), { allowed: false, code: "SESSION_CANCELLED" }));
test("requires correction permission and reason for late backfill", () => {
  assert.deepEqual(evaluateAttendanceRecording(base({ now: after })), { allowed: false, code: "CORRECTION_PERMISSION_REQUIRED" });
  assert.deepEqual(evaluateAttendanceRecording(base({ now: after, actorPermissions: correct,
    reason: "Instructor verified signed class register" })), { allowed: true, action: "correct", status: "present" });
});
test("requires reason and matching revision for changed records", () => {
  const x = { existingStatus: "absent", expectedRevision: 3, actualRevision: 3,
    reason: "Corrected against the signed register", actorPermissions: correct };
  assert.deepEqual(evaluateAttendanceRecording(base(x)), { allowed: true, action: "correct", status: "present" });
  assert.deepEqual(evaluateAttendanceRecording(base({ ...x, actualRevision: 4 })), { allowed: false, code: "REVISION_CONFLICT" });
});
test("treats a repeated identical status as an idempotent no-op", () => assert.deepEqual(evaluateAttendanceRecording(base({
  existingStatus: "present" })), { allowed: true, action: "unchanged", status: "present" }));
test("requires separate excuse permission", () => {
  assert.deepEqual(evaluateAttendanceRecording(base({ requestedStatus: "excused" })),
    { allowed: false, code: "EXCUSE_PERMISSION_REQUIRED" });
  assert.deepEqual(evaluateAttendanceRecording(base({ requestedStatus: "excused", actorPermissions: excuse })),
    { allowed: true, action: "record", status: "excused" });
});
test("fails closed on malformed dates, ranges, statuses and permissions", () => {
  for (const x of [base({ sessionEndsAt: start }), base({ sessionStartsAt: "bad" }),
    base({ requestedStatus: "other" }), base({ actorPermissions: [" attendance.mark"] })]) {
    assert.deepEqual(evaluateAttendanceRecording(x), { allowed: false, code: "INVALID_INPUT" });
  }
});
test("requires bounded correction reasons", () => {
  for (const reason of ["", "short", "x".repeat(501)]) {
    assert.deepEqual(evaluateAttendanceRecording(base({ now: after, actorPermissions: correct, reason })),
      { allowed: false, code: "CORRECTION_REASON_REQUIRED" });
  }
});
