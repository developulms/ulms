const test = require("node:test");
const assert = require("node:assert/strict");
const { TenantContextService } = require("../dist/tenancy/tenant-context.service");
const { AuthorizationService } = require("../dist/authorization/authorization.service");
const { AcademicCalendarService } = require("../dist/academic/academic-calendar.service");

function setup(existingCalendar = null, modifiedCount = 1) {
  const context = new TenantContextService();
  const calls = { inserts: [], updates: [], events: [] };
  const collection = {
    insertOne: async (document, session) => { calls.inserts.push({ document, session }); },
    findOne: async (filter, session) => {
      calls.findOne = { filter, session };
      return existingCalendar;
    },
    updateOne: async (filter, update, session) => {
      calls.updates.push({ filter, update, session });
      return { modifiedCount };
    }
  };
  const collections = { forCollection: (name) => {
    assert.equal(name, "academic_calendars");
    return collection;
  } };
  const session = { id: "session-1" };
  const mongo = { withTransaction: async (operation) => operation(session) };
  const authorization = new AuthorizationService(context);
  const outbox = { append: async (event, activeSession) => {
    calls.events.push({ event, session: activeSession });
    return "event-1";
  } };
  const service = new AcademicCalendarService(mongo, context, authorization, outbox, collections);
  const principal = {
    subjectId: "registrar-1",
    tenantIds: ["university-a"],
    permissions: ["academic.calendar.create", "academic.calendar.read", "academic.calendar.update", "academic.calendar.publish"]
  };
  return { context, calls, service, principal, session };
}

function input() {
  return {
    academicYearCode: "2026_2027",
    name: "Academic Year 2026/27",
    timezone: "Africa/Kampala",
    startDate: "2026-08-01T00:00:00.000Z",
    endDate: "2027-07-31T23:59:59.999Z",
    terms: [{
      code: "T1",
      name: "Semester One",
      startDate: "2026-08-01T00:00:00.000Z",
      endDate: "2026-12-20T23:59:59.999Z"
    }]
  };
}

test("calendar creation writes the tenant-owned record and outbox event in one transaction", async () => {
  const { context, calls, service, principal, session } = setup();
  const calendar = await context.run({
    tenantId: "university-a",
    subjectId: "registrar-1",
    principal
  }, () => service.create(input()));

  assert.equal(calendar.tenantId, "university-a");
  assert.equal(calendar.createdBy, "registrar-1");
  assert.equal(calendar.status, "draft");
  assert.equal(calls.inserts.length, 1);
  assert.equal(calls.inserts[0].session, session);
  assert.equal(calls.events.length, 1);
  assert.equal(calls.events[0].event.eventType, "academic.calendar.created");
  assert.equal(calls.events[0].session, session);
});

test("calendar publication is conditional and emits an event in the same transaction", async () => {
  const existing = {
    _id: "calendar-1",
    tenantId: "university-a",
    academicYearCode: "2026_2027",
    name: "Academic Year 2026/27",
    timezone: "Africa/Kampala",
    startDate: new Date("2026-08-01T00:00:00.000Z"),
    endDate: new Date("2027-07-31T23:59:59.999Z"),
    status: "draft",
    terms: [{ code: "T1", name: "Semester One", startDate: new Date("2026-08-01T00:00:00.000Z"), endDate: new Date("2026-12-20T23:59:59.999Z"), status: "scheduled" }],
    createdBy: "registrar-1",
    updatedBy: "registrar-1",
    createdAt: new Date(),
    updatedAt: new Date()
  };
  const { context, calls, service, principal, session } = setup(existing);
  const published = await context.run({
    tenantId: "university-a",
    subjectId: "registrar-1",
    principal
  }, () => service.publish("calendar-1"));

  assert.equal(published.status, "published");
  assert.deepEqual(calls.updates[0].filter, { _id: "calendar-1", status: "draft", updatedAt: existing.updatedAt });
  assert.equal(calls.updates[0].session, session);
  assert.equal(calls.events[0].event.eventType, "academic.calendar.published");
  assert.equal(calls.events[0].session, session);
});


test("draft term updates are authorized, validated and committed with their outbox event", async () => {
  const existing = {
    _id: "calendar-1",
    tenantId: "university-a",
    academicYearCode: "2026_2027",
    name: "Academic Year 2026/27",
    timezone: "Africa/Kampala",
    startDate: new Date("2026-08-01T00:00:00.000Z"),
    endDate: new Date("2027-07-31T23:59:59.999Z"),
    status: "draft",
    terms: [{ code: "T1", name: "Semester One", startDate: new Date("2026-08-01T00:00:00.000Z"), endDate: new Date("2026-12-20T23:59:59.999Z"), status: "scheduled" }],
    createdBy: "registrar-1",
    updatedBy: "registrar-1",
    createdAt: new Date(),
    updatedAt: new Date()
  };
  const { context, calls, service, principal, session } = setup(existing);
  const updated = await context.run({
    tenantId: "university-a",
    subjectId: "registrar-1",
    principal
  }, () => service.updateTerms("calendar-1", {
    terms: [{
      code: "T2",
      name: "Semester Two",
      startDate: "2027-01-10T00:00:00.000Z",
      endDate: "2027-05-30T00:00:00.000Z"
    }],
    expectedUpdatedAt: existing.updatedAt.toISOString()
  }));

  assert.equal(updated.terms.length, 1);
  assert.equal(updated.terms[0].code, "T2");
  assert.equal(updated.updatedBy, "registrar-1");
  assert.deepEqual(calls.updates[0].filter, { _id: "calendar-1", status: "draft", updatedAt: existing.updatedAt });
  assert.equal(calls.updates[0].session, session);
  assert.equal(calls.events[0].event.eventType, "academic.calendar.terms.updated");
  assert.deepEqual(calls.events[0].event.payload, { calendarId: "calendar-1", termCount: 1 });
  assert.equal(calls.events[0].session, session);
});


test("draft term updates reject stale versions before writes or outbox publication", async () => {
  const existing = {
    _id: "calendar-1", tenantId: "university-a", academicYearCode: "2026_2027",
    name: "Academic Year 2026/27", timezone: "Africa/Kampala",
    startDate: new Date("2026-08-01T00:00:00.000Z"), endDate: new Date("2027-07-31T23:59:59.999Z"),
    status: "draft", terms: [], createdBy: "registrar-1", updatedBy: "registrar-1",
    createdAt: new Date(), updatedAt: new Date("2026-01-01T00:00:00.000Z")
  };
  const { context, calls, service, principal } = setup(existing);
  await assert.rejects(context.run({ tenantId: "university-a", subjectId: "registrar-1", principal }, () =>
    service.updateTerms("calendar-1", {
      terms: [{ code: "T1", name: "Semester One", startDate: "2026-08-01T00:00:00.000Z", endDate: "2026-12-20T23:59:59.999Z" }],
      expectedUpdatedAt: "2025-01-01T00:00:00.000Z"
    })
  ), /changed before its terms were updated/);
  assert.equal(calls.updates.length, 0);
  assert.equal(calls.events.length, 0);
});


test("calendar term compare-and-set race aborts without an outbox event", async () => {
  const existing = {
    _id: "calendar-1", tenantId: "university-a", academicYearCode: "2026_2027",
    name: "Academic Year 2026/27", timezone: "Africa/Kampala",
    startDate: new Date("2026-08-01T00:00:00.000Z"), endDate: new Date("2027-07-31T23:59:59.999Z"),
    status: "draft", terms: [], createdBy: "registrar-1", updatedBy: "registrar-1",
    createdAt: new Date(), updatedAt: new Date("2026-01-01T00:00:00.000Z")
  };
  const { context, calls, service, principal } = setup(existing, 0);
  await assert.rejects(context.run({ tenantId: "university-a", subjectId: "registrar-1", principal }, () =>
    service.updateTerms("calendar-1", {
      terms: [{ code: "T1", name: "Semester One", startDate: "2026-08-01T00:00:00.000Z", endDate: "2026-12-20T23:59:59.999Z" }],
      expectedUpdatedAt: existing.updatedAt.toISOString()
    })
  ), /changed before its terms were updated/);
  assert.equal(calls.updates.length, 1);
  assert.deepEqual(calls.updates[0].filter, { _id: "calendar-1", status: "draft", updatedAt: existing.updatedAt });
  assert.equal(calls.events.length, 0);
});
