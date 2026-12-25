const test = require("node:test");
const assert = require("node:assert/strict");
const { TimetableService } = require("../dist/academic/timetable.service");

test("timetable creation registers its term dependency in the same transaction", async () => {
  const session = { id: "shared-transaction-session" };
  const tenant = { tenantId: "university-a", subjectId: "scheduler-1" };
  const calendar = {
    _id: "calendar-2026",
    tenantId: tenant.tenantId,
    timezone: "Europe/Amsterdam",
    status: "published",
    terms: [{ code: "SEM1", status: "scheduled" }]
  };
  const persisted = [];
  const registrations = [];
  const collections = {
    forCollection(name) {
      if (name === "academic_calendars") {
        return { findOne: async (filter, usedSession) => {
          assert.deepEqual(filter, { _id: calendar._id });
          assert.equal(usedSession, session);
          return calendar;
        } };
      }
      if (name === "academic_timetables") {
        return {
          findOne: async (_filter, usedSession) => {
            assert.equal(usedSession, session);
            return null;
          },
          insertOne: async (document, usedSession) => {
            assert.equal(usedSession, session);
            persisted.push(document);
          }
        };
      }
      throw new Error("Unexpected collection: " + name);
    }
  };
  const mongo = {
    withTransaction: async (callback) => callback(session)
  };
  const tenantContext = { require: () => tenant };
  const authorization = { assertCurrentAllowed: () => undefined };
  const outbox = { append: async (_event, usedSession) => {
    assert.equal(usedSession, session);
  } };
  const termDependencies = {
    register: async (input, usedSession) => {
      registrations.push({ input, session: usedSession });
    }
  };
  const service = new TimetableService(mongo, tenantContext, authorization, outbox, collections, termDependencies);
  const result = await service.create({
    calendarId: calendar._id,
    termCode: "SEM1",
    slots: [{
      id: "slot-1", dayOfWeek: 1, startMinute: 540, endMinute: 600,
      staffIds: [], cohortIds: []
    }]
  });
  assert.equal(persisted.length, 1);
  assert.equal(registrations.length, 1);
  assert.deepEqual(registrations[0], {
    input: {
      calendarId: calendar._id,
      termCode: "SEM1",
      dependencyType: "timetable",
      dependencyId: "timetable:" + tenant.tenantId + ":" + calendar._id + ":SEM1"
    },
    session
  });
  assert.equal(result._id, registrations[0].input.dependencyId);
});
