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
