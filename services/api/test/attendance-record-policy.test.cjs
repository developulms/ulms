const test = require("node:test");
const assert = require("node:assert/strict");
const { createAttendanceRecord } = require("../dist/learning/attendance-record-policy");

const valid = {
  attendanceId: "att-1001", learnerId: "learner-12", offeringId: "offering-4",
  sessionId: "session-2026-01", status: "present",
  occurredAt: "2026-12-20T08:00:00Z", recordedAt: "2026-12-20T08:00:10Z",
  source: "instructor", idempotencyKey: "attendance:session-2026-01:learner-12",
  revision: 1
};

test("creates immutable versioned attendance event", () => {
  const record = createAttendanceRecord(valid);
  assert.equal(record.schemaVersion, 1);
  assert.equal(record.status, "present");
  assert.equal(Object.isFrozen(record), true);
});

test("accepts only explicit attendance outcomes and known sources", () => {
  for (const status of ["present", "absent", "late", "excused"]) {
    assert.equal(createAttendanceRecord({ ...valid, status }).status, status);
  }
  assert.throws(() => createAttendanceRecord({ ...valid, status: "unknown" }), TypeError);
  assert.throws(() => createAttendanceRecord({ ...valid, source: "self_reported" }), TypeError);
});

test("rejects malformed identifiers and untrusted tenant or actor fields", () => {
  assert.throws(() => createAttendanceRecord({ ...valid, learnerId: "../other" }), TypeError);
  assert.throws(() => createAttendanceRecord({ ...valid, tenantId: "tenant-1" }), TypeError);
  assert.throws(() => createAttendanceRecord({ ...valid, actorId: "admin-1" }), TypeError);
  assert.throws(() => createAttendanceRecord({ ...valid, idempotencyKey: "" }), TypeError);
});

test("requires valid UTC event and recording instants in order", () => {
  assert.throws(() => createAttendanceRecord({ ...valid, occurredAt: "yesterday" }), TypeError);
  assert.throws(() => createAttendanceRecord({ ...valid, occurredAt: "2026-12-20T08:00:00+02:00" }), TypeError);
  assert.throws(() => createAttendanceRecord({ ...valid, recordedAt: "2026-12-20T07:59:59Z" }), TypeError);
  assert.throws(() => createAttendanceRecord({ ...valid, occurredAt: "2026-02-30T08:00:00Z" }), TypeError);
});

test("corrections require a different prior record, reason and higher revision", () => {
  assert.throws(() => createAttendanceRecord({ ...valid, correctionOf: "att-0999" }), TypeError);
  assert.throws(() => createAttendanceRecord({ ...valid, correctionOf: "att-1001", correctionReason: "mistake", revision: 2 }), TypeError);
  assert.throws(() => createAttendanceRecord({ ...valid, correctionOf: "att-0999", correctionReason: "Changed after instructor review", revision: 1 }), TypeError);
  const corrected = createAttendanceRecord({
    ...valid, attendanceId: "att-1002", status: "late", correctionOf: "att-0999",
    correctionReason: "Corrected after instructor review", revision: 2
  });
  assert.equal(corrected.correctionOf, "att-0999");
  assert.equal(corrected.revision, 2);
});

test("rejects unknown keys, invalid revision and non-object input", () => {
  assert.throws(() => createAttendanceRecord({ ...valid, geolocation: "51.9,4.2" }), TypeError);
  assert.throws(() => createAttendanceRecord({ ...valid, revision: 0 }), TypeError);
  assert.throws(() => createAttendanceRecord(null), TypeError);
});
