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
test("permits authorized marking during an open session", () => assert.deepEqual(
  evaluateAttendanceRecording(input()), { allowed: true, action: "record", status: "present" }));
test("requires explicit mark permission", () => assert.deepEqual(
  evaluateAttendanceRecording(input({ actorPermissions: [] })), { allowed: false, code: "MARK_PERMISSION_REQUIRED" }));
test("rejects pre-session marking", () => assert.deepEqual(
  evaluateAttendanceRecording(input({ now: new Date(start.getTime() - 1) })), { allowed: false, code: "SESSION_NOT_STARTED" }));
test("rejects cancelled sessions", () => assert.deepEqual(
  evaluateAttendanceRecording(input({ sessionState: "cancelled", actorPermissions: correct,
    reason: "Correcting a historical attendance record", now: after })), { allowed: false, code: "SESSION_CANCELLED" }));
test("requires correction permission and reason for late backfill", () => {
  assert.deepEqual(evaluateAttendanceRecording(input({ now: after })),
    { allowed: false, code: "CORRECTION_PERMISSION_REQUIRED" });
  assert.deepEqual(evaluateAttendanceRecording(input({ now: after, actorPermissions: correct,
    reason: "Instructor verified the paper attendance sheet" })),
    { allowed: true, action: "correct", status: "present" });
});
test("requires reason, permission and matching revision for changed records", () => {
  const base = { existingStatus: "absent", expectedRevision: 4, actualRevision: 4,
    reason: "Corrected against the signed class register", actorPermissions: correct };
  assert.deepEqual(evaluateAttendanceRecording(input(base)), { allowed: true, action: "correct", status: "present" });
  assert.deepEqual(evaluateAttendanceRecording(input({ ...base, actualRevision: 5 })),
    { allowed: false, code: "REVISION_CONFLICT" });
});
test("treats identical repeated status as an idempotent no-op", () => assert.deepEqual(
  evaluateAttendanceRecording(input({ existingStatus: "present" })),
  { allowed: true, action: "unchanged", status: "present" }));
test("requires separate permission to mark excused", () => {
  assert.deepEqual(evaluateAttendanceRecording(input({ requestedStatus: "excused" })),
    { allowed: false, code: "EXCUSE_PERMISSION_REQUIRED" });
  assert.deepEqual(evaluateAttendanceRecording(input({ requestedStatus: "excused", actorPermissions: excuse })),
    { allowed: true, action: "record", status: "excused" });
});
test("fails closed for malformed values", () => {
  for (const candidate of [input({ sessionEndsAt: start }), input({ sessionStartsAt: "invalid" }),
    input({ requestedStatus: "unknown" }), input({ actorPermissions: [" attendance.mark"] })]) {
    assert.deepEqual(evaluateAttendanceRecording(candidate), { allowed: false, code: "INVALID_INPUT" });
  }
});
test("requires a bounded correction reason", () => {
  for (const reason of ["", "short", "x".repeat(501)]) {
    assert.deepEqual(evaluateAttendanceRecording(input({ now: after, actorPermissions: correct, reason })),
      { allowed: false, code: "CORRECTION_REASON_REQUIRED" });
  }
});
