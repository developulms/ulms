const test = require("node:test");
const assert = require("node:assert/strict");
const { AttendanceService } = require("../dist/learning/attendance.service");

test("attendance session creation persists and registers its term dependency in the same transaction", async () => {
  const session = { id: "shared-session" };
  const tenant = { tenantId: "university-a", subjectId: "instructor-1" };
  const offering = {
    _id: "offering-1", tenantId: tenant.tenantId, academicTermId: "calendar-2026:SEM1", status: "active"
  };
  const persisted = [];
  const dependencies = [];
  const events = [];
  const collections = {
    forCollection(name) {
      if (name === "academic_course_offerings") return {
        findOne: async (filter, usedSession) => {
          assert.deepEqual(filter, { _id: offering._id, status: "active" });
          assert.equal(usedSession, session);
          return offering;
        }
      };
      if (name === "academic_calendars") return {
        findOne: async (filter, usedSession) => {
          assert.deepEqual(filter, { _id: "calendar-2026" });
          assert.equal(usedSession, session);
          return {
            _id: "calendar-2026", tenantId: tenant.tenantId, timezone: "UTC", status: "published",
            terms: [{ code: "SEM1", status: "scheduled", startDate: new Date("2026-09-01T00:00:00.000Z"), endDate: new Date("2026-12-31T00:00:00.000Z") }]
          };
        }
      };
      if (name === "academic_calendar_policies") return {
        findOne: async () => null
      };
      if (name === "learning_attendance_sessions") return {
        insertOne: async (document, usedSession) => {
          assert.equal(usedSession, session);
          persisted.push(document);
        }
      };
      throw new Error("Unexpected collection: " + name);
    }
  };
  const mongo = { withTransaction: async callback => callback(session) };
  const tenantContext = { require: () => tenant };
  const authorization = { assertCurrentAllowed: () => undefined };
  const outbox = { append: async (event, usedSession) => {
    assert.equal(usedSession, session);
    events.push(event);
  } };
  const termDependencies = { register: async (input, usedSession) => {
    dependencies.push({ input, session: usedSession });
  } };
  const service = new AttendanceService(mongo, tenantContext, authorization, outbox, collections, termDependencies);
  const startsAt = "2026-09-01T09:00:00.000Z";
  const endsAt = "2026-09-01T10:00:00.000Z";
  const result = await service.createSession({ courseOfferingId: "offering-1", title: "Seminar 1", startsAt, endsAt });
  assert.equal(persisted.length, 1);
  assert.equal(dependencies.length, 1);
  assert.deepEqual(dependencies[0], {
    input: { calendarId: "calendar-2026", termCode: "SEM1", dependencyType: "attendance", dependencyId: persisted[0]._id },
    session
  });
  assert.equal(events.length, 1);
  assert.equal(result.status, "scheduled");
  assert.equal(result.courseOfferingId, "offering-1");
});

test("attendance session creation rejects unsafe request objects before persistence", async () => {
  const service = new AttendanceService(
    { withTransaction: async () => assert.fail("transaction must not start") },
    { require: () => ({ tenantId: "university-a", subjectId: "instructor-1" }) },
    { assertCurrentAllowed: () => undefined },
    { append: async () => undefined },
    { forCollection: () => assert.fail("collection must not be accessed") },
    { register: async () => undefined }
  );
  const input = { courseOfferingId: "offering-1", title: "Seminar 1", startsAt: "2026-09-01T09:00:00.000Z", endsAt: "2026-09-01T10:00:00.000Z" };
  Object.defineProperty(input, "title", { enumerable: true, get() { throw new Error("hostile getter"); } });
  await assert.rejects(service.createSession(input), /own data properties/i);
});


test("attendance input rejects proxy-backed records before executing reflection traps", async () => {
  const service = new AttendanceService(
    { withTransaction: async () => assert.fail("transaction must not start") },
    { require: () => ({ tenantId: "university-a", subjectId: "instructor-1" }) },
    { assertCurrentAllowed: () => undefined },
    { append: async () => undefined },
    { forCollection: () => assert.fail("collection must not be accessed") },
    { register: async () => undefined }
  );
  const valid = {
    courseOfferingId: "offering-1",
    title: "Seminar 1",
    startsAt: "2026-09-01T09:00:00.000Z",
    endsAt: "2026-09-01T10:00:00.000Z"
  };
  let trapCalls = 0;
  const hostile = [
    new Proxy(valid, { getPrototypeOf() { trapCalls += 1; throw new Error("prototype trap"); } }),
    new Proxy(valid, { ownKeys() { trapCalls += 1; throw new Error("keys trap"); } }),
    new Proxy(valid, { getOwnPropertyDescriptor() { trapCalls += 1; throw new Error("descriptor trap"); } })
  ];
  for (const input of hostile) {
    await assert.rejects(service.createSession(input), /plain, non-proxy data object/i);
  }
  assert.equal(trapCalls, 0);
});


test("attendance sessions outside the published academic term are rejected before writes", async () => {
  const session = { id: "shared-session" };
  const tenant = { tenantId: "university-a", subjectId: "instructor-1" };
  const writes = [];
  const collections = {
    forCollection(name) {
      if (name === "academic_course_offerings") return { findOne: async () => ({
        _id: "offering-1", tenantId: tenant.tenantId, academicTermId: "calendar-2026:SEM1", status: "active"
      }) };
      if (name === "academic_calendars") return { findOne: async () => ({
        _id: "calendar-2026", tenantId: tenant.tenantId, timezone: "UTC", status: "published",
        terms: [{ code: "SEM1", status: "scheduled", startDate: new Date("2026-09-01T00:00:00.000Z"), endDate: new Date("2026-12-31T00:00:00.000Z") }]
      }) };
      if (name === "learning_attendance_sessions") return { insertOne: async () => writes.push("insert") };
      throw new Error("Unexpected collection: " + name);
    }
  };
  const service = new AttendanceService(
    { withTransaction: callback => callback(session) },
    { require: () => tenant },
    { assertCurrentAllowed: () => undefined },
    { append: async () => writes.push("outbox") },
    collections,
    { register: async () => writes.push("dependency") }
  );
  await assert.rejects(service.createSession({
    courseOfferingId: "offering-1", title: "Out of term",
    startsAt: "2027-01-02T09:00:00.000Z", endsAt: "2027-01-02T10:00:00.000Z"
  }), /entirely within their academic term/i);
  assert.deepEqual(writes, []);
});

test("attendance sessions overlapping a pinned institutional holiday are rejected", async () => {
  const session = { id: "shared-session" };
  const tenant = { tenantId: "university-a", subjectId: "instructor-1" };
  const writes = [];
  const collections = {
    forCollection(name) {
      if (name === "academic_course_offerings") return { findOne: async () => ({
        _id: "offering-1", tenantId: tenant.tenantId, academicTermId: "calendar-2026:SEM1", status: "active"
      }) };
      if (name === "academic_calendars") return { findOne: async () => ({
        _id: "calendar-2026", tenantId: tenant.tenantId, timezone: "UTC", status: "published",
        policyRef: { policyId: "policy-1", policyCode: "DEFAULT", version: 2 },
        terms: [{ code: "SEM1", status: "scheduled", startDate: new Date("2026-09-01T00:00:00.000Z"), endDate: new Date("2026-12-31T00:00:00.000Z") }]
      }) };
      if (name === "academic_calendar_policies") return { findOne: async (filter, usedSession) => {
        assert.deepEqual(filter, { _id: "policy-1" });
        assert.equal(usedSession, session);
        return {
          _id: "policy-1", tenantId: tenant.tenantId, policyCode: "DEFAULT", version: 2,
          timezone: "UTC", status: "retired",
          holidays: [{ code: "FOUNDERS", name: "Founders Day", startDate: new Date("2026-09-15T00:00:00.000Z"), endDate: new Date("2026-09-15T23:59:59.999Z") }]
        };
      } };
      if (name === "learning_attendance_sessions") return { insertOne: async () => writes.push("insert") };
      throw new Error("Unexpected collection: " + name);
    }
  };
  const service = new AttendanceService(
    { withTransaction: callback => callback(session) },
    { require: () => tenant },
    { assertCurrentAllowed: () => undefined },
    { append: async () => writes.push("outbox") },
    collections,
    { register: async () => writes.push("dependency") }
  );
  await assert.rejects(service.createSession({
    courseOfferingId: "offering-1", title: "Holiday session",
    startsAt: "2026-09-15T09:00:00.000Z", endsAt: "2026-09-15T10:00:00.000Z"
  }), /institutional holiday/i);
  assert.deepEqual(writes, []);
});


test("attendance service identifier boundaries reject coercible non-string values without invoking conversion hooks", async () => {
  let coercions = 0;
  const hostile = {
    toString() { coercions += 1; throw new Error("identifier coercion executed"); },
    [Symbol.toPrimitive]() { coercions += 1; throw new Error("identifier coercion executed"); }
  };
  const service = new AttendanceService(
    { withTransaction: async () => assert.fail("transaction must not start") },
    { require: () => assert.fail("tenant context must not be resolved") },
    { assertCurrentAllowed: () => assert.fail("authorization must not run") },
    { append: async () => assert.fail("outbox must not be written") },
    { forCollection: () => assert.fail("collections must not be accessed") },
    { register: async () => assert.fail("term dependency must not be registered") }
  );
  const timestamp = "2026-09-01T09:00:00.000Z";
  await assert.rejects(service.listSessions(hostile), /valid course offering identifier/i);
  await assert.rejects(service.openSession(hostile, timestamp), /valid attendance session identifier/i);
  await assert.rejects(service.closeSession(hostile, timestamp), /valid attendance session identifier/i);
  await assert.rejects(service.cancelSession(hostile, { reason: "A valid cancellation reason", expectedUpdatedAt: timestamp }), /valid attendance session identifier/i);
  await assert.rejects(service.recordAttendance(hostile, { enrollmentId: "enrollment-1", status: "present" }), /valid attendance session identifier/i);
  await assert.rejects(service.listRecords(hostile), /valid session identifier/i);
  assert.equal(coercions, 0);
});


test("attendance correction fails closed when the BSON int revision ceiling is reached", async () => {
  const session = { id: "shared-session" };
  const tenant = { tenantId: "university-a", subjectId: "instructor-1", principal: { permissions: ["attendance.mark", "attendance.correct"] } };
  const existing = {
    _id: "record-1", tenantId: tenant.tenantId, sessionId: "123e4567-e89b-12d3-a456-426614174000",
    courseOfferingId: "offering-1", enrollmentId: "enrollment-1", studentResourceId: "student-1",
    status: "absent", revision: 2147483647, recordedBy: "instructor-1",
    recordedAt: new Date("2026-09-01T09:00:00.000Z"), updatedAt: new Date("2026-09-01T09:00:00.000Z")
  };
  const writes = [];
  const collections = {
    forCollection(name) {
      if (name === "learning_attendance_sessions") return { findOne: async () => ({
        _id: existing.sessionId, tenantId: tenant.tenantId, courseOfferingId: "offering-1",
        startsAt: new Date("2026-09-01T08:00:00.000Z"), endsAt: new Date("2026-09-01T18:00:00.000Z"),
        status: "open", revision: 1
      }) };
      if (name === "tenant_resource_registry") return { findOne: async () => ({
        _id: "resource-1", tenantId: tenant.tenantId, resourceType: "enrollment",
        resourceId: "enrollment-1", parentResourceId: "offering-1", studentResourceId: "student-1", status: "active"
      }) };
      if (name === "learning_attendance_records") return {
        findOne: async () => existing,
        updateOne: async () => { writes.push("record-update"); return { modifiedCount: 1 }; }
      };
      if (name === "learning_attendance_corrections") return {
        insertOne: async () => { writes.push("correction-insert"); }
      };
      throw new Error("Unexpected collection: " + name);
    }
  };
  const service = new AttendanceService(
    { withTransaction: callback => callback(session) },
    { require: () => tenant },
    { assertCurrentAllowed: () => undefined },
    { append: async () => writes.push("outbox") },
    collections,
    { register: async () => undefined }
  );
  await assert.rejects(service.recordAttendance(existing.sessionId, {
    enrollmentId: "enrollment-1", status: "present", expectedRevision: existing.revision,
    reason: "Correcting a previously recorded attendance status"
  }), /revision is exhausted/i);
  assert.deepEqual(writes, []);
});


test("attendance cancellation releases its academic-term dependency and emits its event in the same transaction", async () => {
  const transaction = { id: "attendance-cancellation-transaction" };
  const tenant = { tenantId: "university-a", subjectId: "registrar-1" };
  const sessionId = "d6f7a8b9-1234-4abc-8def-1234567890ab";
  const updatedAt = new Date("2026-09-01T08:00:00.000Z");
  const calls = [];
  const collections = {
    forCollection(name) {
      if (name === "learning_attendance_sessions") return {
        findOne: async (filter, usedTransaction) => {
          assert.deepEqual(filter, { _id: sessionId });
          assert.equal(usedTransaction, transaction);
          return {
            _id: sessionId, tenantId: tenant.tenantId, courseOfferingId: "offering-1",
            calendarId: "calendar-2026", termCode: "SEM1", title: "Seminar 1",
            startsAt: new Date("2026-09-01T09:00:00.000Z"),
            endsAt: new Date("2026-09-01T10:00:00.000Z"),
            status: "scheduled", revision: 3, createdBy: "instructor-1",
            updatedBy: "registrar-1", createdAt: updatedAt, updatedAt
          };
        },
        updateOne: async (filter, update, usedTransaction) => {
          assert.deepEqual(filter, { _id: sessionId, status: "scheduled", updatedAt });
          assert.equal(usedTransaction, transaction);
          assert.equal(update.$set.status, "cancelled");
          assert.equal(update.$set.cancellationReason, "Institutional schedule withdrawn");
          assert.equal(update.$inc.revision, 1);
          calls.push("session-cancelled");
          return { modifiedCount: 1 };
        }
      };
      if (name === "learning_attendance_records") return {
        countDocuments: async (filter, usedTransaction) => {
          assert.deepEqual(filter, { sessionId });
          assert.equal(usedTransaction, transaction);
          return 0;
        }
      };
      throw new Error("Unexpected collection: " + name);
    }
  };
  const service = new AttendanceService(
    { withTransaction: async callback => callback(transaction) },
    { require: () => tenant },
    { assertCurrentAllowed: () => undefined },
    { append: async (event, usedTransaction) => {
      assert.equal(usedTransaction, transaction);
      assert.equal(event.eventType, "learning.attendance.session.cancelled");
      assert.equal(event.aggregateId, sessionId);
      assert.equal(event.payload.reason, "Institutional schedule withdrawn");
      calls.push("outbox-event");
    } },
    collections,
    { releaseIfRegistered: async (dependency, usedTransaction) => {
      assert.deepEqual(dependency, {
        calendarId: "calendar-2026", termCode: "SEM1",
        dependencyType: "attendance", dependencyId: sessionId
      });
      assert.equal(usedTransaction, transaction);
      calls.push("term-dependency-released");
    } }
  );

  const result = await service.cancelSession(sessionId, {
    reason: "Institutional schedule withdrawn",
    expectedUpdatedAt: updatedAt.toISOString()
  });

  assert.deepEqual(calls, ["session-cancelled", "term-dependency-released", "outbox-event"]);
  assert.equal(result.status, "cancelled");
  assert.equal(result.revision, 4);
  assert.equal(result.cancellationReason, "Institutional schedule withdrawn");
});
