const test = require("node:test");
const assert = require("node:assert/strict");
const { ForbiddenException } = require("@nestjs/common");
const { TenantContextService } = require("../dist/tenancy/tenant-context.service");
const { AuthorizationService } = require("../dist/authorization/authorization.service");
const { AcademicCalendarService } = require("../dist/academic/academic-calendar.service");

function setup(existingCalendar = null, permissions = ["academic.calendar.create", "academic.calendar.read", "academic.calendar.update", "academic.calendar.publish", "academic.calendar.archive", "academic.calendar.reopen", "academic.calendar.term.activate", "academic.calendar.term.complete", "academic.calendar.term.cancel", "academic.calendar.term.dependency.manage", "academic.calendar.revision.restore"], existingPolicy = null, dependencyRows = [], domainRows = {}) {
  const context = new TenantContextService();
  const calls = { inserts: [], updates: [], events: [], revisions: [], revisionRows: [], dependencyFind: [], dependencyInserts: [], dependencyUpdates: [], dependencyGuardUpdates: [], dependencyGuardInserts: [], sourceRevision: null, sourceRevisionFind: null };
  const collection = {
    insertOne: async (document, session) => { calls.inserts.push({ document, session }); },
    findOne: async (filter, session) => {
      calls.findOne = { filter, session };
      return existingCalendar;
    },
    updateOne: async (filter, update, session) => {
      calls.updates.push({ filter, update, session });
      return { modifiedCount: 1 };
    }
  };
  const policyCollection = {
    findOne: async (filter, session) => { calls.policyFind = { filter, session }; return existingPolicy; }
  };
  const policyGuardCollection = {
    findOne: async (filter, session) => { calls.policyGuardFind = { filter, session }; return { _id: "university-a:STANDARD", tenantId: "university-a", policyCode: "STANDARD", revision: 1, updatedAt: new Date() }; },
    updateOne: async (filter, update, session) => { calls.policyGuardUpdate = { filter, update, session }; return { modifiedCount: 1 }; },
    insertOne: async (document, session) => { calls.policyGuardInsert = { document, session }; }
  };
  const dependencyGuardCollection = {
    findOne: async (filter, session) => { calls.dependencyGuardFind = { filter, session }; return { _id: "university-a:calendar-cancel:T1", tenantId: "university-a", calendarId: "calendar-cancel", termCode: "T1", revision: 1, updatedAt: new Date() }; },
    insertOne: async (document, session) => { calls.dependencyGuardInserts.push({ document, session }); },
    updateOne: async (filter, update, session) => { calls.dependencyGuardUpdates.push({ filter, update, session }); return { modifiedCount: 1 }; }
  };
  const dependencyCollection = {
    findOne: async (filter, session) => {
      calls.dependencyFindOne = { filter, session };
      return dependencyRows.find((row) => row._id === filter._id && row.calendarId === filter.calendarId && row.termCode === filter.termCode && row.status === filter.status) ?? null;
    },
    insertOne: async (document, session) => { calls.dependencyInserts.push({ document, session }); dependencyRows.push(document); },
    updateOne: async (filter, update, session) => { calls.dependencyUpdates.push({ filter, update, session }); const row = dependencyRows.find((entry) => entry._id === filter._id); if (row) Object.assign(row, update.$set); return { modifiedCount: 1 }; },
    find: (filter, session) => {
      let limitValue;
      let sortValue;
      const cursor = {
        sort: (sort) => { sortValue = sort; return cursor; },
        limit: (limit) => { limitValue = limit; return cursor; },
        toArray: async () => {
          calls.dependencyFind.push({ filter, session, limit: limitValue, sort: sortValue });
          const rows = dependencyRows.filter((row) => row.calendarId === filter.calendarId &&
            (filter.status === undefined || row.status === filter.status) &&
            (filter.termCode === undefined || row.termCode === filter.termCode));
          if (sortValue) rows.sort((a, b) => sortValue.createdAt * (a.createdAt - b.createdAt) || sortValue._id * a._id.localeCompare(b._id));
          return rows.slice(0, limitValue);
        }
      };
      return cursor;
    }
  };
  const revisionCollection = {
    findOne: async (filter, session) => { calls.sourceRevisionFind = { filter, session }; return calls.sourceRevision; },
    insertOne: async (document, session) => { calls.revisions.push({ document, session }); },
    find: (filter, session) => ({ sort: (sort) => { calls.revisionFind = { filter, session }; calls.revisionSort = sort; return { limit: (limit) => { calls.revisionLimit = limit; return { toArray: async () => calls.revisionRows }; } }; } })
  };
  const domainCollection = (key) => ({
    findOne: async (filter, session) => {
      calls.domainFinds = calls.domainFinds || [];
      calls.domainFinds.push({ key, filter, session });
      const row = domainRows[key];
      if (!row) return null;
      return Object.entries(filter).every(([field, value]) => row[field] === value) ? row : null;
    }
  });
  const collections = { forCollection: (name) => {
    if (name === "academic_course_offerings") return domainCollection("offering");
    if (name === "tenant_resource_registry") return domainCollection("enrollment");
    if (name === "academic_grade_assessments") return domainCollection("assessment");
    if (name === "academic_calendars") return collection;
    if (name === "academic_calendar_revisions") return revisionCollection;
    if (name === "academic_calendar_policies") return policyCollection;
    if (name === "academic_calendar_policy_guards") return policyGuardCollection;
    if (name === "academic_term_dependencies") return dependencyCollection;
    if (name === "academic_term_dependency_guards") return dependencyGuardCollection;
    throw new Error("Unexpected collection: " + name);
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
    permissions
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
  assert.equal(calls.revisions.length, 1);
  assert.equal(calls.revisions[0].document.action, "created");
  assert.equal(calls.revisions[0].document.snapshot.status, "draft");
  assert.equal(calls.revisions[0].session, session);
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
  assert.ok(published.updatedAt.getTime() > existing.updatedAt.getTime());
  assert.deepEqual(calls.updates[0].filter, { _id: "calendar-1", status: "draft" });
  assert.equal(calls.updates[0].session, session);
  assert.equal(calls.events[0].event.eventType, "academic.calendar.published");
  assert.equal(calls.events[0].session, session);
  assert.equal(calls.revisions[0].document.action, "published");
  assert.equal(calls.revisions[0].document.snapshot.status, "published");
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
  assert.ok(updated.updatedAt.getTime() > existing.updatedAt.getTime());
  assert.deepEqual(calls.updates[0].filter, { _id: "calendar-1", status: "draft", updatedAt: existing.updatedAt });
  assert.equal(calls.updates[0].session, session);
  assert.equal(calls.events[0].event.eventType, "academic.calendar.terms.updated");
  assert.deepEqual(calls.events[0].event.payload, { calendarId: "calendar-1", termCount: 1 });
  assert.equal(calls.events[0].session, session);
});


test("draft term updates reject stale versions without writing or publishing", async () => {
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
    updatedAt: new Date("2026-12-10T07:00:00.000Z")
  };
  const { context, calls, service, principal } = setup(existing);
  await assert.rejects(
    context.run({
      tenantId: "university-a",
      subjectId: "registrar-1",
      principal
    }, () => service.updateTerms("calendar-1", {
      terms: [{ code: "T2", name: "Semester Two", startDate: "2027-01-10T00:00:00.000Z", endDate: "2027-05-30T00:00:00.000Z" }],
      expectedUpdatedAt: "2026-12-09T07:00:00.000Z"
    })),
    /changed since term editing began/
  );
  assert.equal(calls.updates.length, 0);
  assert.equal(calls.events.length, 0);
});


test("draft term updates require the dedicated permission and reject published calendars", async () => {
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
    updatedAt: new Date("2026-12-10T07:00:00.000Z")
  };
  const unauthorized = setup(existing, ["academic.calendar.read"]);
  await assert.rejects(
    unauthorized.context.run({
      tenantId: "university-a",
      subjectId: "registrar-1",
      principal: unauthorized.principal
    }, () => unauthorized.service.updateTerms("calendar-1", {
      terms: [],
      expectedUpdatedAt: existing.updatedAt.toISOString()
    })),
    ForbiddenException
  );
  assert.equal(unauthorized.calls.updates.length, 0);
  assert.equal(unauthorized.calls.events.length, 0);

  const published = setup({ ...existing, status: "published" });
  await assert.rejects(
    published.context.run({
      tenantId: "university-a",
      subjectId: "registrar-1",
      principal: published.principal
    }, () => published.service.updateTerms("calendar-1", {
      terms: [],
      expectedUpdatedAt: existing.updatedAt.toISOString()
    })),
    ForbiddenException
  );
  assert.equal(published.calls.updates.length, 0);
  assert.equal(published.calls.events.length, 0);
});


test("draft calendar metadata updates preserve terms and publish an outbox event transactionally", async () => {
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
    updatedAt: new Date("2026-12-10T07:00:00.000Z")
  };
  const { context, calls, service, principal, session } = setup(existing);
  const updated = await context.run({
    tenantId: "university-a",
    subjectId: "registrar-1",
    principal
  }, () => service.updateMetadata("calendar-1", {
    academicYearCode: "AY_2026_27",
    name: "Academic Year 2026/27 Revised",
    timezone: "Europe/Amsterdam",
    startDate: "2026-08-01T00:00:00.000Z",
    endDate: "2027-07-31T23:59:59.999Z",
    expectedUpdatedAt: existing.updatedAt.toISOString()
  }));

  assert.equal(updated.academicYearCode, "AY_2026_27");
  assert.equal(updated.name, "Academic Year 2026/27 Revised");
  assert.equal(updated.timezone, "Europe/Amsterdam");
  assert.equal(updated.terms[0].code, "T1");
  assert.ok(updated.updatedAt.getTime() > existing.updatedAt.getTime());
  assert.deepEqual(calls.updates[0].filter, { _id: "calendar-1", status: "draft", updatedAt: existing.updatedAt });
  assert.equal(calls.updates[0].session, session);
  assert.equal(calls.events[0].event.eventType, "academic.calendar.updated");
  assert.equal(calls.events[0].session, session);
});

test("draft calendar metadata updates reject stale versions, invalid term boundaries and missing permission", async () => {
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
    updatedAt: new Date("2026-12-10T07:00:00.000Z")
  };
  const payload = {
    academicYearCode: "AY_2026_27",
    name: "Academic Year 2026/27 Revised",
    timezone: "Europe/Amsterdam",
    startDate: "2026-08-01T00:00:00.000Z",
    endDate: "2027-07-31T23:59:59.999Z",
    expectedUpdatedAt: existing.updatedAt.toISOString()
  };
  const stale = setup(existing);
  await assert.rejects(
    stale.context.run({ tenantId: "university-a", subjectId: "registrar-1", principal: stale.principal },
      () => stale.service.updateMetadata("calendar-1", { ...payload, expectedUpdatedAt: "2026-12-09T07:00:00.000Z" })),
    /changed since metadata editing began/
  );
  assert.equal(stale.calls.updates.length, 0);
  assert.equal(stale.calls.events.length, 0);

  const invalidRange = setup(existing);
  await assert.rejects(
    invalidRange.context.run({ tenantId: "university-a", subjectId: "registrar-1", principal: invalidRange.principal },
      () => invalidRange.service.updateMetadata("calendar-1", { ...payload, startDate: "2027-01-01T00:00:00.000Z" })),
    /must have valid dates within its academic calendar/
  );
  assert.equal(invalidRange.calls.updates.length, 0);
  assert.equal(invalidRange.calls.events.length, 0);

  const unauthorized = setup(existing, ["academic.calendar.read"]);
  await assert.rejects(
    unauthorized.context.run({ tenantId: "university-a", subjectId: "registrar-1", principal: unauthorized.principal },
      () => unauthorized.service.updateMetadata("calendar-1", payload)),
    ForbiddenException
  );
  assert.equal(unauthorized.calls.updates.length, 0);
  assert.equal(unauthorized.calls.events.length, 0);
});


test("published calendar archival is leaf-safe, versioned and transactional", async () => {
  const existing = {
    _id: "calendar-1",
    tenantId: "university-a",
    academicYearCode: "2026_2027",
    name: "Academic Year 2026/27",
    timezone: "Africa/Kampala",
    startDate: new Date("2026-08-01T00:00:00.000Z"),
    endDate: new Date("2027-07-31T23:59:59.999Z"),
    status: "published",
    terms: [{ code: "T1", name: "Semester One", startDate: new Date("2026-08-01T00:00:00.000Z"), endDate: new Date("2026-12-20T23:59:59.999Z"), status: "completed" }],
    publishedAt: new Date("2026-08-01T00:00:00.000Z"),
    createdBy: "registrar-1",
    updatedBy: "registrar-1",
    createdAt: new Date(),
    updatedAt: new Date("2026-12-10T07:00:00.000Z")
  };
  const { context, calls, service, principal, session } = setup(existing);
  const archived = await context.run({
    tenantId: "university-a",
    subjectId: "registrar-1",
    principal
  }, () => service.archive("calendar-1", {
    expectedUpdatedAt: existing.updatedAt.toISOString()
  }));

  assert.equal(archived.status, "archived");
  assert.equal(archived.publishedAt, existing.publishedAt);
  assert.ok(archived.updatedAt.getTime() > existing.updatedAt.getTime());
  assert.deepEqual(calls.updates[0].filter, { _id: "calendar-1", status: "published", updatedAt: existing.updatedAt });
  assert.equal(calls.updates[0].session, session);
  assert.equal(calls.events[0].event.eventType, "academic.calendar.archived");
  assert.equal(calls.events[0].session, session);
});

test("calendar archival rejects active terms, stale versions and missing permission", async () => {
  const existing = {
    _id: "calendar-1",
    tenantId: "university-a",
    academicYearCode: "2026_2027",
    name: "Academic Year 2026/27",
    timezone: "Africa/Kampala",
    startDate: new Date("2026-08-01T00:00:00.000Z"),
    endDate: new Date("2027-07-31T23:59:59.999Z"),
    status: "published",
    terms: [{ code: "T1", name: "Semester One", startDate: new Date("2026-08-01T00:00:00.000Z"), endDate: new Date("2026-12-20T23:59:59.999Z"), status: "active" }],
    publishedAt: new Date("2026-08-01T00:00:00.000Z"),
    createdBy: "registrar-1",
    updatedBy: "registrar-1",
    createdAt: new Date(),
    updatedAt: new Date("2026-12-10T07:00:00.000Z")
  };
  const active = setup(existing);
  await assert.rejects(
    active.context.run({ tenantId: "university-a", subjectId: "registrar-1", principal: active.principal },
      () => active.service.archive("calendar-1", { expectedUpdatedAt: existing.updatedAt.toISOString() })),
    /active academic term cannot be archived/
  );
  assert.equal(active.calls.updates.length, 0);
  assert.equal(active.calls.events.length, 0);

  const stale = setup({ ...existing, terms: [{ ...existing.terms[0], status: "completed" }] });
  await assert.rejects(
    stale.context.run({ tenantId: "university-a", subjectId: "registrar-1", principal: stale.principal },
      () => stale.service.archive("calendar-1", { expectedUpdatedAt: "2026-12-09T07:00:00.000Z" })),
    /changed before archival/
  );
  assert.equal(stale.calls.updates.length, 0);
  assert.equal(stale.calls.events.length, 0);

  const unauthorized = setup({ ...existing, terms: [{ ...existing.terms[0], status: "completed" }] }, ["academic.calendar.read"]);
  await assert.rejects(
    unauthorized.context.run({ tenantId: "university-a", subjectId: "registrar-1", principal: unauthorized.principal },
      () => unauthorized.service.archive("calendar-1", { expectedUpdatedAt: existing.updatedAt.toISOString() })),
    ForbiddenException
  );
  assert.equal(unauthorized.calls.updates.length, 0);
  assert.equal(unauthorized.calls.events.length, 0);
});

test("reopening restores only previously published archived calendars", async () => {
  const existing = {
    _id: "calendar-1",
    tenantId: "university-a",
    academicYearCode: "2026_2027",
    name: "Academic Year 2026/27",
    timezone: "Africa/Kampala",
    startDate: new Date("2026-08-01T00:00:00.000Z"),
    endDate: new Date("2027-07-31T23:59:59.999Z"),
    status: "archived",
    terms: [{ code: "T1", name: "Semester One", startDate: new Date("2026-08-01T00:00:00.000Z"), endDate: new Date("2026-12-20T23:59:59.999Z"), status: "completed" }],
    publishedAt: new Date("2026-08-01T00:00:00.000Z"),
    createdBy: "registrar-1",
    updatedBy: "registrar-1",
    createdAt: new Date(),
    updatedAt: new Date("2026-12-10T07:00:00.000Z")
  };
  const { context, calls, service, principal, session } = setup(existing);
  const reopened = await context.run({
    tenantId: "university-a",
    subjectId: "registrar-1",
    principal
  }, () => service.reopen("calendar-1", {
    expectedUpdatedAt: existing.updatedAt.toISOString()
  }));

  assert.equal(reopened.status, "published");
  assert.equal(reopened.publishedAt, existing.publishedAt);
  assert.ok(reopened.updatedAt.getTime() > existing.updatedAt.getTime());
  assert.deepEqual(calls.updates[0].filter, { _id: "calendar-1", status: "archived", updatedAt: existing.updatedAt });
  assert.equal(calls.updates[0].session, session);
  assert.equal(calls.events[0].event.eventType, "academic.calendar.reopened");
  assert.equal(calls.events[0].session, session);

  const neverPublished = setup({ ...existing, publishedAt: undefined });
  await assert.rejects(
    neverPublished.context.run({ tenantId: "university-a", subjectId: "registrar-1", principal: neverPublished.principal },
      () => neverPublished.service.reopen("calendar-1", { expectedUpdatedAt: existing.updatedAt.toISOString() })),
    /previously published archived calendars/
  );
  assert.equal(neverPublished.calls.updates.length, 0);
  assert.equal(neverPublished.calls.events.length, 0);
});


test("scheduled academic term activation is exclusive, versioned and transactional", async () => {
  const existing = {
    _id: "calendar-1",
    tenantId: "university-a",
    academicYearCode: "2026_2027",
    name: "Academic Year 2026/27",
    timezone: "Africa/Kampala",
    startDate: new Date("2026-08-01T00:00:00.000Z"),
    endDate: new Date("2027-07-31T23:59:59.999Z"),
    status: "published",
    terms: [
      { code: "T1", name: "Semester One", startDate: new Date("2026-08-01T00:00:00.000Z"), endDate: new Date("2026-12-20T23:59:59.999Z"), status: "scheduled" },
      { code: "T2", name: "Semester Two", startDate: new Date("2027-01-10T00:00:00.000Z"), endDate: new Date("2027-05-30T23:59:59.999Z"), status: "scheduled" }
    ],
    publishedAt: new Date("2026-08-01T00:00:00.000Z"),
    createdBy: "registrar-1",
    updatedBy: "registrar-1",
    createdAt: new Date(),
    updatedAt: new Date("2026-12-10T07:00:00.000Z")
  };
  const { context, calls, service, principal, session } = setup(existing);
  const activated = await context.run({
    tenantId: "university-a",
    subjectId: "registrar-1",
    principal
  }, () => service.activateTerm("calendar-1", "T1", {
    expectedUpdatedAt: existing.updatedAt.toISOString()
  }));

  assert.equal(activated.terms[0].status, "active");
  assert.equal(activated.terms[1].status, "scheduled");
  assert.ok(activated.updatedAt.getTime() > existing.updatedAt.getTime());
  assert.deepEqual(calls.updates[0].filter, { _id: "calendar-1", status: "published", updatedAt: existing.updatedAt });
  assert.equal(calls.updates[0].session, session);
  assert.equal(calls.events[0].event.eventType, "academic.calendar.term.activated");
  assert.deepEqual(calls.events[0].event.payload, { calendarId: "calendar-1", termCode: "T1" });
  assert.equal(calls.events[0].session, session);
});

test("term activation rejects concurrent active terms, stale versions and missing permission", async () => {
  const existing = {
    _id: "calendar-1",
    tenantId: "university-a",
    academicYearCode: "2026_2027",
    name: "Academic Year 2026/27",
    timezone: "Africa/Kampala",
    startDate: new Date("2026-08-01T00:00:00.000Z"),
    endDate: new Date("2027-07-31T23:59:59.999Z"),
    status: "published",
    terms: [
      { code: "T1", name: "Semester One", startDate: new Date("2026-08-01T00:00:00.000Z"), endDate: new Date("2026-12-20T23:59:59.999Z"), status: "active" },
      { code: "T2", name: "Semester Two", startDate: new Date("2027-01-10T00:00:00.000Z"), endDate: new Date("2027-05-30T00:00:00.000Z"), status: "scheduled" }
    ],
    publishedAt: new Date("2026-08-01T00:00:00.000Z"),
    createdBy: "registrar-1",
    updatedBy: "registrar-1",
    createdAt: new Date(),
    updatedAt: new Date("2026-12-10T07:00:00.000Z")
  };
  const active = setup(existing);
  await assert.rejects(
    active.context.run({ tenantId: "university-a", subjectId: "registrar-1", principal: active.principal },
      () => active.service.activateTerm("calendar-1", "T2", { expectedUpdatedAt: existing.updatedAt.toISOString() })),
    /already active in this calendar/
  );
  assert.equal(active.calls.updates.length, 0);
  assert.equal(active.calls.events.length, 0);

  const scheduled = { ...existing, terms: existing.terms.map((term) => ({ ...term, status: "scheduled" })) };
  const stale = setup(scheduled);
  await assert.rejects(
    stale.context.run({ tenantId: "university-a", subjectId: "registrar-1", principal: stale.principal },
      () => stale.service.activateTerm("calendar-1", "T2", { expectedUpdatedAt: "2026-12-09T07:00:00.000Z" })),
    /changed before term activation/
  );
  assert.equal(stale.calls.updates.length, 0);
  assert.equal(stale.calls.events.length, 0);

  const unauthorized = setup(scheduled, ["academic.calendar.read"]);
  await assert.rejects(
    unauthorized.context.run({ tenantId: "university-a", subjectId: "registrar-1", principal: unauthorized.principal },
      () => unauthorized.service.activateTerm("calendar-1", "T2", { expectedUpdatedAt: existing.updatedAt.toISOString() })),
    ForbiddenException
  );
  assert.equal(unauthorized.calls.updates.length, 0);
  assert.equal(unauthorized.calls.events.length, 0);
});

test("only an active academic term can be completed", async () => {
  const existing = {
    _id: "calendar-1",
    tenantId: "university-a",
    academicYearCode: "2026_2027",
    name: "Academic Year 2026/27",
    timezone: "Africa/Kampala",
    startDate: new Date("2026-08-01T00:00:00.000Z"),
    endDate: new Date("2027-07-31T23:59:59.999Z"),
    status: "published",
    terms: [{ code: "T1", name: "Semester One", startDate: new Date("2026-08-01T00:00:00.000Z"), endDate: new Date("2026-12-20T23:59:59.999Z"), status: "active" }],
    publishedAt: new Date("2026-08-01T00:00:00.000Z"),
    createdBy: "registrar-1",
    updatedBy: "registrar-1",
    createdAt: new Date(),
    updatedAt: new Date("2026-12-10T07:00:00.000Z")
  };
  const { context, calls, service, principal, session } = setup(existing);
  const completed = await context.run({
    tenantId: "university-a",
    subjectId: "registrar-1",
    principal
  }, () => service.completeTerm("calendar-1", "T1", {
    expectedUpdatedAt: existing.updatedAt.toISOString()
  }));
  assert.equal(completed.terms[0].status, "completed");
  assert.ok(completed.updatedAt.getTime() > existing.updatedAt.getTime());
  assert.equal(calls.events[0].event.eventType, "academic.calendar.term.completed");
  assert.deepEqual(calls.events[0].event.payload, { calendarId: "calendar-1", termCode: "T1" });
  assert.equal(calls.updates[0].session, session);

  const scheduled = setup({ ...existing, terms: [{ ...existing.terms[0], status: "scheduled" }] });
  await assert.rejects(
    scheduled.context.run({ tenantId: "university-a", subjectId: "registrar-1", principal: scheduled.principal },
      () => scheduled.service.completeTerm("calendar-1", "T1", { expectedUpdatedAt: existing.updatedAt.toISOString() })),
    /Only active academic terms can be completed/
  );
  assert.equal(scheduled.calls.updates.length, 0);
  assert.equal(scheduled.calls.events.length, 0);
});


function publishedPolicy() {
  return {
    _id: "policy-1", tenantId: "university-a", policyCode: "STANDARD", version: 3,
    name: "Standard academic calendar", status: "published", timezone: "Africa/Kampala",
    effectiveFrom: new Date("2026-01-01T00:00:00.000Z"), effectiveTo: null,
    academicYearBoundary: { month: 8, day: 1 },
    termRules: {
      minimumTerms: 1, maximumTerms: 3,
      minimumDurationDays: 1, maximumDurationDays: 200,
      minimumGapDays: 0, maximumGapDays: 100
    },
    registrationWindowDays: 30, examinationWindowDays: 30, holidays: [],
    createdBy: "registrar-1", createdAt: new Date("2025-01-01T00:00:00.000Z")
  };
}

test("calendar creation pins an immutable published policy version in the same transaction", async () => {
  const { context, calls, service, principal, session } = setup(null, undefined, publishedPolicy());
  const payload = { ...input(), policyId: "policy-1" };
  const calendar = await context.run(
    { tenantId: "university-a", subjectId: "registrar-1", principal },
    () => service.create(payload)
  );
  assert.deepEqual(calendar.policyRef, { policyId: "policy-1", policyCode: "STANDARD", version: 3 });
  assert.equal(Object.prototype.hasOwnProperty.call(calendar, "policyId"), false);
  assert.deepEqual(calls.policyFind.filter, { _id: "policy-1" });
  assert.equal(calls.policyFind.session, session);
  assert.deepEqual(calls.inserts[0].document.policyRef, calendar.policyRef);
  assert.deepEqual(calls.revisions[0].document.snapshot.policyRef, calendar.policyRef);
  assert.equal(calls.inserts[0].session, session);
});

test("calendar policy pinning rejects unpublished policies and policy rule violations", async () => {
  const unpublished = { ...publishedPolicy(), status: "draft" };
  const first = setup(null, undefined, unpublished);
  await assert.rejects(
    first.context.run(
      { tenantId: "university-a", subjectId: "registrar-1", principal: first.principal },
      () => first.service.create({ ...input(), policyId: "policy-1" })
    ),
    /Only a published policy can be newly pinned/
  );
  assert.equal(first.calls.inserts.length, 0);

  const invalid = setup(null, undefined, { ...publishedPolicy(), termRules: { ...publishedPolicy().termRules, minimumTerms: 2 } });
  await assert.rejects(
    invalid.context.run(
      { tenantId: "university-a", subjectId: "registrar-1", principal: invalid.principal },
      () => invalid.service.create({ ...input(), policyId: "policy-1" })
    ),
    /term count is outside the pinned policy limits/
  );
  assert.equal(invalid.calls.inserts.length, 0);
});


test("draft term updates revalidate the pinned policy version before writing", async () => {
  const existing = {
    _id: "calendar-pinned", tenantId: "university-a", academicYearCode: "2026_2027",
    name: "Academic Year 2026/27", timezone: "Africa/Kampala",
    startDate: new Date("2026-08-01T00:00:00.000Z"), endDate: new Date("2027-07-31T23:59:59.999Z"),
    status: "draft",
    terms: [{ code: "T1", name: "Semester One", startDate: new Date("2026-08-01T00:00:00.000Z"), endDate: new Date("2026-12-20T23:59:59.999Z"), status: "scheduled" }],
    policyRef: { policyId: "policy-1", policyCode: "STANDARD", version: 3 },
    createdBy: "registrar-1", updatedBy: "registrar-1",
    createdAt: new Date("2026-01-01T00:00:00.000Z"), updatedAt: new Date("2026-01-02T00:00:00.000Z")
  };
  const policy = { ...publishedPolicy(), termRules: { ...publishedPolicy().termRules, minimumTerms: 2 } };
  const { context, calls, service, principal } = setup(existing, undefined, policy);
  await assert.rejects(
    context.run(
      { tenantId: "university-a", subjectId: "registrar-1", principal },
      () => service.updateTerms("calendar-pinned", {
        terms: [{ code: "T1", name: "Semester One", startDate: "2026-08-01T00:00:00.000Z", endDate: "2026-12-20T23:59:59.999Z" }],
        expectedUpdatedAt: existing.updatedAt.toISOString()
      })
    ),
    /term count is outside the pinned policy limits/
  );
  assert.equal(calls.updates.length, 0);
  assert.equal(calls.events.length, 0);
});


test("pinned policy inter-term gaps use institutional local dates across daylight-saving transitions", async () => {
  const policy = {
    ...publishedPolicy(), timezone: "Europe/Amsterdam",
    academicYearBoundary: { month: 8, day: 1 },
    termRules: {
      minimumTerms: 2, maximumTerms: 2,
      minimumDurationDays: 1, maximumDurationDays: 2,
      minimumGapDays: 1, maximumGapDays: 1
    }
  };
  const payload = {
    ...input(),
    timezone: "Europe/Amsterdam",
    startDate: "2026-08-01T00:00:00+02:00",
    endDate: "2027-07-31T23:59:59+02:00",
    policyId: "policy-1",
    terms: [
      { code: "T1", name: "Spring block one", startDate: "2027-03-27T00:00:00+01:00", endDate: "2027-03-27T23:59:59+01:00" },
      { code: "T2", name: "Spring block two", startDate: "2027-03-29T00:00:00+02:00", endDate: "2027-03-30T23:59:59+02:00" }
    ]
  };
  const { context, calls, service, principal } = setup(null, undefined, policy);
  const calendar = await context.run(
    { tenantId: "university-a", subjectId: "registrar-1", principal },
    () => service.create(payload)
  );
  assert.equal(calendar.policyRef.version, 3);
  assert.equal(calls.inserts.length, 1);
});


test("new calendars cannot pin retired policies", async () => {
  const retired = {
    _id: "policy-retired", tenantId: "university-a", policyCode: "STANDARD", version: 3,
    name: "Standard policy", status: "retired", timezone: "Africa/Kampala",
    effectiveFrom: new Date("2026-01-01T00:00:00.000Z"), effectiveTo: null,
    academicYearBoundary: { month: 8, day: 1 },
    termRules: { minimumTerms: 1, maximumTerms: 3, minimumDurationDays: 1, maximumDurationDays: 200, minimumGapDays: 0, maximumGapDays: 100 },
    registrationWindowDays: 30, examinationWindowDays: 30, holidays: [],
    createdBy: "registrar-1", createdAt: new Date("2025-01-01T00:00:00.000Z")
  };
  const { context, calls, service, principal } = setup(null, undefined, retired);
  await assert.rejects(
    context.run(
      { tenantId: "university-a", subjectId: "registrar-1", principal },
      () => service.create({ ...input(), policyId: "policy-retired" })
    ),
    /Only a published policy can be newly pinned/
  );
  assert.equal(calls.inserts.length, 0);
});

test("existing calendars retain their immutable retired policy pin for safe term edits", async () => {
  const existing = {
    _id: "calendar-retired-policy", tenantId: "university-a", academicYearCode: "2026_2027",
    name: "Academic Year 2026/27", timezone: "Africa/Kampala",
    startDate: new Date("2026-08-01T00:00:00.000Z"), endDate: new Date("2027-07-31T23:59:59.999Z"),
    status: "draft",
    terms: [{ code: "T1", name: "Semester One", startDate: new Date("2026-08-01T00:00:00.000Z"), endDate: new Date("2026-12-20T23:59:59.999Z"), status: "scheduled" }],
    policyRef: { policyId: "policy-retired", policyCode: "STANDARD", version: 3 },
    createdBy: "registrar-1", updatedBy: "registrar-1",
    createdAt: new Date("2026-01-01T00:00:00.000Z"), updatedAt: new Date("2026-01-02T00:00:00.000Z")
  };
  const retired = {
    _id: "policy-retired", tenantId: "university-a", policyCode: "STANDARD", version: 3,
    name: "Standard policy", status: "retired", timezone: "Africa/Kampala",
    effectiveFrom: new Date("2026-01-01T00:00:00.000Z"), effectiveTo: null,
    academicYearBoundary: { month: 8, day: 1 },
    termRules: { minimumTerms: 1, maximumTerms: 3, minimumDurationDays: 1, maximumDurationDays: 200, minimumGapDays: 0, maximumGapDays: 100 },
    registrationWindowDays: 30, examinationWindowDays: 30, holidays: [],
    createdBy: "registrar-1", createdAt: new Date("2025-01-01T00:00:00.000Z")
  };
  const { context, calls, service, principal, session } = setup(existing, undefined, retired);
  const updated = await context.run(
    { tenantId: "university-a", subjectId: "registrar-1", principal },
    () => service.updateTerms("calendar-retired-policy", {
      terms: [{ code: "T1", name: "Semester One", startDate: "2026-08-01T00:00:00.000Z", endDate: "2026-12-20T23:59:59.999Z" }],
      expectedUpdatedAt: existing.updatedAt.toISOString()
    })
  );
  assert.deepEqual(updated.policyRef, existing.policyRef);
  assert.equal(calls.policyFind.session, session);
  assert.equal(calls.policyGuardUpdate, undefined);
  assert.equal(calls.updates.length, 1);
});


function publishedCalendarForCancellation(status = "scheduled") {
  const createdAt = new Date("2026-01-01T00:00:00.000Z");
  return {
    _id: "calendar-cancel", tenantId: "university-a", academicYearCode: "2026_2027",
    name: "Academic Year 2026/27", timezone: "Africa/Kampala",
    startDate: new Date("2026-08-01T00:00:00.000Z"), endDate: new Date("2027-07-31T23:59:59.999Z"),
    status: "published",
    terms: [{ code: "T1", name: "Semester One", startDate: new Date("2026-08-01T00:00:00.000Z"), endDate: new Date("2026-12-20T23:59:59.999Z"), status }],
    createdBy: "registrar-1", updatedBy: "registrar-1",
    createdAt, updatedAt: new Date("2026-02-01T00:00:00.000Z")
  };
}

test("scheduled term cancellation uses dependency guard, CAS, outbox and immutable reasoned revision", async () => {
  const existing = publishedCalendarForCancellation();
  const { context, calls, service, principal, session } = setup(existing);
  const reason = "The institution approved a revised academic delivery schedule.";
  const updated = await context.run(
    { tenantId: "university-a", subjectId: "registrar-1", principal },
    () => service.cancelTerm("calendar-cancel", "T1", {
      expectedUpdatedAt: existing.updatedAt.toISOString(), reason
    })
  );
  assert.equal(updated.terms[0].status, "cancelled");
  assert.ok(updated.updatedAt.getTime() > existing.updatedAt.getTime());
  assert.deepEqual(calls.dependencyFind[0].filter, {
    calendarId: "calendar-cancel", termCode: "T1", status: "active"
  });
  assert.equal(calls.dependencyFind[0].session, session);
  assert.equal(calls.dependencyFind[0].limit, 1);
  assert.equal(calls.dependencyGuardUpdates[0].session, session);
  assert.deepEqual(calls.dependencyGuardUpdates[0].filter, { _id: "university-a:calendar-cancel:T1" });
  assert.deepEqual(calls.updates[0].filter, {
    _id: "calendar-cancel", status: "published", updatedAt: existing.updatedAt
  });
  assert.equal(calls.updates[0].session, session);
  assert.equal(calls.events[0].event.eventType, "academic.calendar.term.cancelled");
  assert.deepEqual(calls.events[0].event.payload, {
    calendarId: "calendar-cancel", termCode: "T1", reason
  });
  assert.equal(calls.events[0].session, session);
  assert.equal(calls.revisions[0].document.action, "term-cancelled");
  assert.equal(calls.revisions[0].document.reason, reason);
  assert.equal(calls.revisions[0].document.snapshot.terms[0].status, "cancelled");
  assert.equal(calls.revisions[0].session, session);
});

test("term cancellation is blocked by active registered dependencies", async () => {
  const existing = publishedCalendarForCancellation();
  const dependency = {
    _id: "dependency-1", tenantId: "university-a", calendarId: "calendar-cancel",
    termCode: "T1", dependencyType: "timetable", dependencyId: "timetable-1", status: "active"
  };
  const { context, calls, service, principal } = setup(existing, undefined, null, [dependency]);
  await assert.rejects(
    context.run(
      { tenantId: "university-a", subjectId: "registrar-1", principal },
      () => service.cancelTerm("calendar-cancel", "T1", {
        expectedUpdatedAt: existing.updatedAt.toISOString(),
        reason: "The institution approved a revised academic delivery schedule."
      })
    ),
    /active timetable, course, enrolment, attendance, assessment or finance dependencies/
  );
  assert.equal(calls.updates.length, 0);
  assert.equal(calls.events.length, 0);
  assert.equal(calls.revisions.length, 0);
});

test("term cancellation rejects active/completed terms, stale versions and invalid reasons", async () => {
  const active = publishedCalendarForCancellation("active");
  const { context, service, principal, calls } = setup(active);
  const run = (calendar, reason, token) => context.run(
    { tenantId: "university-a", subjectId: "registrar-1", principal },
    () => service.cancelTerm(calendar._id, "T1", { expectedUpdatedAt: token, reason })
  );
  await assert.rejects(run(active, "A valid cancellation reason for governance.", active.updatedAt.toISOString()), /Only scheduled academic terms/);
  const scheduled = publishedCalendarForCancellation();
  await assert.rejects(run(scheduled, "short", scheduled.updatedAt.toISOString()), /between 10 and 500/);
  const staleSetup = setup(scheduled);
  await assert.rejects(
    staleSetup.context.run(
      { tenantId: "university-a", subjectId: "registrar-1", principal: staleSetup.principal },
      () => staleSetup.service.cancelTerm(scheduled._id, "T1", {
        expectedUpdatedAt: "2026-02-02T00:00:00.000Z",
        reason: "A valid cancellation reason for governance."
      })
    ),
    /changed before term cancellation/
  );
  assert.equal(calls.updates.length, 0);
  assert.equal(calls.events.length, 0);
  assert.equal(calls.revisions.length, 0);
  assert.equal(staleSetup.calls.updates.length, 0);
  assert.equal(staleSetup.calls.events.length, 0);
});


test("dependency registration and release share the cancellation serialization guard and transaction", async () => {
  const existing = publishedCalendarForCancellation();
  const setupResult = setup(existing, undefined, undefined, [], {
    assessment: { _id: "assessment-42", tenantId: "university-a", courseOfferingId: "offering-42" },
    offering: { _id: "offering-42", tenantId: "university-a", academicTermId: "calendar-cancel:T1" }
  });
  const { context, calls, service, principal, session } = setupResult;
  const dependency = await context.run(
    { tenantId: "university-a", subjectId: "registrar-1", principal },
    () => service.registerTermDependency("calendar-cancel", "T1", {
      dependencyType: "assessment", dependencyId: "assessment-42"
    })
  );
  assert.equal(dependency.status, "active");
  assert.equal(dependency.dependencyId, "assessment-42");
  assert.equal(calls.dependencyGuardUpdates[0].session, session);
  assert.equal(calls.dependencyInserts[0].session, session);
  assert.equal(calls.events[0].event.eventType, "academic.calendar.term.dependency.registered");
  assert.equal(calls.events[0].session, session);

  const dependencyRow = { ...dependency };
  const released = await context.run(
    { tenantId: "university-a", subjectId: "registrar-1", principal },
    () => service.releaseTermDependency("calendar-cancel", "T1", dependency._id, {
      reason: "The linked timetable was withdrawn by the academic office."
    })
  );
  assert.deepEqual(released, { dependencyId: dependency._id, status: "released" });
  assert.equal(calls.dependencyFindOne.filter._id, dependency._id);
  assert.equal(calls.dependencyUpdates[0].filter.status, "active");
  assert.equal(calls.dependencyUpdates[0].update.$set.status, "released");
  assert.equal(calls.dependencyUpdates[0].session, session);
  assert.equal(calls.dependencyGuardUpdates.length, 2);
  assert.equal(calls.events[1].event.eventType, "academic.calendar.term.dependency.released");
  assert.equal(calls.events[1].event.payload.reason, "The linked timetable was withdrawn by the academic office.");
  assert.equal(calls.events[1].session, session);
});

test("term dependency registration rejects closed terms and strict payload extras", async () => {
  const cancelled = publishedCalendarForCancellation("cancelled");
  const { context, calls, service, principal } = setup(cancelled);
  await assert.rejects(
    context.run(
      { tenantId: "university-a", subjectId: "registrar-1", principal },
      () => service.registerTermDependency("calendar-cancel", "T1", {
        dependencyType: "timetable", dependencyId: "timetable-42"
      })
    ),
    /Dependencies can only be registered/
  );
  await assert.rejects(
    context.run(
      { tenantId: "university-a", subjectId: "registrar-1", principal },
      () => service.registerTermDependency("calendar-cancel", "T1", {
        dependencyType: "timetable", dependencyId: "timetable-42", tenantId: "forged"
      })
    ),
    /Only dependencyType and dependencyId/
  );
  assert.equal(calls.dependencyInserts.length, 0);
  assert.equal(calls.events.length, 0);
});


function draftCalendarForRestore() {
  const createdAt = new Date("2026-01-01T00:00:00.000Z");
  return {
    _id: "calendar-restore", tenantId: "university-a", academicYearCode: "2026_2027",
    name: "Current Draft Calendar", timezone: "Africa/Kampala",
    startDate: new Date("2026-08-01T00:00:00.000Z"), endDate: new Date("2027-07-31T23:59:59.999Z"),
    status: "draft",
    terms: [{ code: "T1", name: "Current Semester", startDate: new Date("2026-09-01T00:00:00.000Z"), endDate: new Date("2026-12-20T23:59:59.999Z"), status: "scheduled" }],
    createdBy: "registrar-1", updatedBy: "registrar-1",
    createdAt, updatedAt: new Date("2026-02-01T00:00:00.000Z")
  };
}

function historicalDraftRevision(calendar) {
  return {
    _id: "revision-source-1", tenantId: "university-a", calendarId: calendar._id,
    calendarUpdatedAt: new Date("2026-01-15T00:00:00.000Z"),
    action: "metadata-updated", recordedAt: new Date("2026-01-15T00:00:00.000Z"),
    recordedBy: "registrar-1",
    snapshot: {
      ...calendar,
      academicYearCode: "2026_2027",
      name: "Historical Draft Calendar",
      startDate: new Date("2026-08-01T00:00:00.000Z"),
      endDate: new Date("2027-07-31T23:59:59.999Z"),
      terms: [{ code: "T1", name: "Historical Semester", startDate: new Date("2026-08-01T00:00:00.000Z"), endDate: new Date("2026-12-20T23:59:59.999Z"), status: "scheduled" }],
      status: "draft"
    }
  };
}

test("historical draft restore uses source snapshot, optimistic CAS, outbox and a new reasoned revision", async () => {
  const existing = draftCalendarForRestore();
  const { context, calls, service, principal, session } = setup(existing);
  calls.sourceRevision = historicalDraftRevision(existing);
  const reason = "The academic office approved restoration of the earlier draft schedule.";
  const restored = await context.run(
    { tenantId: "university-a", subjectId: "registrar-1", principal },
    () => service.restoreRevision(existing._id, {
      sourceRevisionId: calls.sourceRevision._id,
      expectedUpdatedAt: existing.updatedAt.toISOString(),
      reason
    })
  );
  assert.equal(restored.name, "Historical Draft Calendar");
  assert.equal(restored.terms[0].name, "Historical Semester");
  assert.ok(restored.updatedAt.getTime() > existing.updatedAt.getTime());
  assert.deepEqual(calls.sourceRevisionFind.filter, { _id: "revision-source-1", calendarId: existing._id });
  assert.equal(calls.sourceRevisionFind.session, session);
  assert.deepEqual(calls.updates[0].filter, { _id: existing._id, status: "draft", updatedAt: existing.updatedAt });
  assert.equal(calls.updates[0].session, session);
  assert.equal(calls.events[0].event.eventType, "academic.calendar.revision.restored");
  assert.equal(calls.events[0].event.payload.sourceRevisionId, "revision-source-1");
  assert.equal(calls.events[0].event.payload.reason, reason);
  assert.equal(calls.events[0].session, session);
  assert.equal(calls.revisions[0].document.action, "revision-restored");
  assert.equal(calls.revisions[0].document.reason, reason);
  assert.equal(calls.revisions[0].document.snapshot.name, "Historical Draft Calendar");
  assert.equal(calls.revisions[0].session, session);
});

test("revision restore rejects published calendars, non-draft source snapshots, active dependencies and stale tokens", async () => {
  const published = { ...draftCalendarForRestore(), status: "published" };
  const denied = setup(published);
  await assert.rejects(
    denied.context.run(
      { tenantId: "university-a", subjectId: "registrar-1", principal: denied.principal },
      () => denied.service.restoreRevision(published._id, {
        sourceRevisionId: "revision-source-1", expectedUpdatedAt: published.updatedAt.toISOString(),
        reason: "The academic office approved restoration of the earlier draft schedule."
      })
    ),
    /only be restored while the calendar is a draft/
  );

  const existing = draftCalendarForRestore();
  const dependency = { _id: "dependency-active", tenantId: "university-a", calendarId: existing._id, termCode: "T1", dependencyType: "timetable", dependencyId: "timetable-1", status: "active" };
  const blocked = setup(existing, undefined, null, [dependency]);
  blocked.calls.sourceRevision = historicalDraftRevision(existing);
  await assert.rejects(
    blocked.context.run(
      { tenantId: "university-a", subjectId: "registrar-1", principal: blocked.principal },
      () => blocked.service.restoreRevision(existing._id, {
        sourceRevisionId: "revision-source-1", expectedUpdatedAt: existing.updatedAt.toISOString(),
        reason: "The academic office approved restoration of the earlier draft schedule."
      })
    ),
    /active downstream dependencies/
  );
  assert.equal(blocked.calls.updates.length, 0);
  assert.equal(blocked.calls.events.length, 0);

  const invalidSource = setup(existing);
  invalidSource.calls.sourceRevision = {
    ...historicalDraftRevision(existing),
    snapshot: { ...historicalDraftRevision(existing).snapshot, status: "published" }
  };
  await assert.rejects(
    invalidSource.context.run(
      { tenantId: "university-a", subjectId: "registrar-1", principal: invalidSource.principal },
      () => invalidSource.service.restoreRevision(existing._id, {
        sourceRevisionId: "revision-source-1", expectedUpdatedAt: existing.updatedAt.toISOString(),
        reason: "The academic office approved restoration of the earlier draft schedule."
      })
    ),
    /not a restorable draft snapshot/
  );
});


test("revision restore rejects stale concurrency tokens and missing source revisions", async () => {
  const existing = draftCalendarForRestore();
  const stale = setup(existing);
  stale.calls.sourceRevision = historicalDraftRevision(existing);
  await assert.rejects(
    stale.context.run(
      { tenantId: "university-a", subjectId: "registrar-1", principal: stale.principal },
      () => stale.service.restoreRevision(existing._id, {
        sourceRevisionId: "revision-source-1",
        expectedUpdatedAt: "2026-02-02T00:00:00.000Z",
        reason: "The academic office approved restoration of the earlier draft schedule."
      })
    ),
    /changed before revision restore/
  );
  assert.equal(stale.calls.updates.length, 0);

  const missing = setup(existing);
  await assert.rejects(
    missing.context.run(
      { tenantId: "university-a", subjectId: "registrar-1", principal: missing.principal },
      () => missing.service.restoreRevision(existing._id, {
        sourceRevisionId: "revision-missing",
        expectedUpdatedAt: existing.updatedAt.toISOString(),
        reason: "The academic office approved restoration of the earlier draft schedule."
      })
    ),
    /requested academic calendar revision was not found/
  );
  assert.equal(missing.calls.updates.length, 0);
  assert.equal(missing.calls.events.length, 0);
});


test("pinned institutional policy enforces registration and examination window lengths", async () => {
  const valid = {
    ...input(),
    policyId: "policy-1",
    terms: [{
      ...input().terms[0],
      registrationStartDate: "2026-07-20T00:00:00.000Z",
      registrationEndDate: "2026-07-31T23:59:59.999Z",
      examinationStartDate: "2026-12-21T00:00:00.000Z",
      examinationEndDate: "2026-12-30T23:59:59.999Z"
    }]
  };
  const accepted = setup(null, undefined, publishedPolicy());
  const calendar = await accepted.context.run(
    { tenantId: "university-a", subjectId: "registrar-1", principal: accepted.principal },
    () => accepted.service.create(valid)
  );
  assert.ok(calendar.terms[0].registrationStartDate instanceof Date);
  assert.ok(calendar.terms[0].examinationEndDate instanceof Date);
  assert.ok(accepted.calls.revisions[0].document.snapshot.terms[0].registrationStartDate instanceof Date);

  const registrationTooLong = {
    ...valid,
    terms: [{
      ...valid.terms[0],
      registrationStartDate: "2026-07-01T00:00:00.000Z",
      registrationEndDate: "2026-07-31T23:59:59.999Z"
    }]
  };
  const registrationSetup = setup(null, undefined, publishedPolicy());
  await assert.rejects(
    registrationSetup.context.run(
      { tenantId: "university-a", subjectId: "registrar-1", principal: registrationSetup.principal },
      () => registrationSetup.service.create(registrationTooLong)
    ),
    /registration window exceeds the pinned policy limit/
  );

  const examinationTooLong = {
    ...valid,
    terms: [{
      ...valid.terms[0],
      examinationStartDate: "2026-12-21T00:00:00.000Z",
      examinationEndDate: "2027-01-20T23:59:59.999Z"
    }]
  };
  const examinationSetup = setup(null, undefined, publishedPolicy());
  await assert.rejects(
    examinationSetup.context.run(
      { tenantId: "university-a", subjectId: "registrar-1", principal: examinationSetup.principal },
      () => examinationSetup.service.create(examinationTooLong)
    ),
    /examination window exceeds the pinned policy limit/
  );
});

test("pinned institutional policy blocks calendar and term boundaries and windows on holidays", async () => {
  const holidayPolicy = {
    ...publishedPolicy(),
    holidays: [{
      code: "FOUNDATION",
      name: "Institutional Foundation Day",
      startDate: new Date("2026-07-25T00:00:00.000Z"),
      endDate: new Date("2026-07-26T23:59:59.999Z")
    }]
  };
  const payload = {
    ...input(),
    policyId: "policy-1",
    terms: [{
      ...input().terms[0],
      registrationStartDate: "2026-07-20T00:00:00.000Z",
      registrationEndDate: "2026-07-31T23:59:59.999Z"
    }]
  };
  const registration = setup(null, undefined, holidayPolicy);
  await assert.rejects(
    registration.context.run(
      { tenantId: "university-a", subjectId: "registrar-1", principal: registration.principal },
      () => registration.service.create(payload)
    ),
    /registration window overlaps an institutional holiday/
  );
  assert.equal(registration.calls.inserts.length, 0);

  const boundaryPolicy = {
    ...publishedPolicy(),
    holidays: [{
      code: "YEAR-START",
      name: "Academic Year Opening Closure",
      startDate: new Date("2026-08-01T00:00:00.000Z"),
      endDate: new Date("2026-08-01T23:59:59.999Z")
    }]
  };
  const boundary = setup(null, undefined, boundaryPolicy);
  await assert.rejects(
    boundary.context.run(
      { tenantId: "university-a", subjectId: "registrar-1", principal: boundary.principal },
      () => boundary.service.create({ ...input(), policyId: "policy-1" })
    ),
    /calendar boundaries cannot fall on an institutional holiday/
  );
  assert.equal(boundary.calls.inserts.length, 0);
});


test("academic term dependency listing is tenant-scoped, bounded and requires an existing calendar term", async () => {
  const calendar = {
    _id: "calendar-list", tenantId: "university-a", status: "published",
    terms: [{ code: "T1", status: "scheduled" }]
  };
  const rows = [
    { _id: "dep-1", tenantId: "university-a", calendarId: "calendar-list", termCode: "T1", dependencyType: "timetable", dependencyId: "tt-1", status: "active", createdBy: "registrar-1", createdAt: new Date("2026-01-01T00:00:00.000Z") },
    { _id: "dep-2", tenantId: "university-a", calendarId: "calendar-list", termCode: "T1", dependencyType: "finance", dependencyId: "fee-1", status: "released", createdBy: "registrar-1", createdAt: new Date("2026-01-02T00:00:00.000Z") },
    { _id: "other-term", tenantId: "university-a", calendarId: "calendar-list", termCode: "T2", dependencyType: "assessment", dependencyId: "a-1", status: "active", createdBy: "registrar-1", createdAt: new Date("2026-01-03T00:00:00.000Z") }
  ];
  const { context, calls, service, principal } = setup(calendar, ["academic.calendar.read"], null, rows);
  const result = await context.run({
    tenantId: "university-a", subjectId: "registrar-1", principal
  }, () => service.listTermDependencies("calendar-list", "T1"));
  assert.deepEqual(result.map((row) => row._id), ["dep-2", "dep-1"]);
  assert.deepEqual(calls.dependencyFind[0].filter, { calendarId: "calendar-list", termCode: "T1" });
  assert.equal(calls.dependencyFind[0].limit, 200);
  assert.deepEqual(calls.dependencyFind[0].sort, { createdAt: -1, _id: 1 });
  await assert.rejects(context.run({
    tenantId: "university-a", subjectId: "registrar-1", principal
  }, () => service.listTermDependencies("calendar-list", "T2")), /Academic calendar term was not found/);
  await assert.rejects(context.run({
    tenantId: "university-a", subjectId: "registrar-1", principal
  }, () => service.listTermDependencies("calendar-list", "bad term")), /termCode must contain/);
});

test("manual term dependencies require an existing tenant assessment linked to the selected term", async () => {
  const existing = { _id: "calendar-1", tenantId: "university-a", status: "published", terms: [{ code: "T1", status: "scheduled" }] };
  const offering = { _id: "offering-1", tenantId: "university-a", academicTermId: "calendar-1:T1", status: "active" };
  const assessment = { _id: "assessment-1", tenantId: "university-a", courseOfferingId: "offering-1" };
  const { context, calls, service, principal, session } = setup(existing, undefined, null, [], { offering, assessment });
  const created = await context.run({ tenantId: "university-a", subjectId: "registrar-1", principal }, () =>
    service.registerTermDependency("calendar-1", "T1", { dependencyType: "assessment", dependencyId: "assessment-1" }));
  assert.equal(created.dependencyId, "assessment-1");
  assert.ok(calls.domainFinds.some(call => call.key === "assessment" && call.session === session));
  assert.ok(calls.domainFinds.some(call => call.key === "offering" && call.session === session));
  assert.equal(calls.dependencyInserts.length, 1);
});

test("manual term dependencies reject assessments assigned to a different term", async () => {
  const existing = { _id: "calendar-1", tenantId: "university-a", status: "published", terms: [{ code: "T1", status: "scheduled" }] };
  const offering = { _id: "offering-1", tenantId: "university-a", academicTermId: "calendar-2:T1", status: "active" };
  const assessment = { _id: "assessment-1", tenantId: "university-a", courseOfferingId: "offering-1" };
  const { context, calls, service, principal } = setup(existing, undefined, null, [], { offering, assessment });
  await assert.rejects(context.run({ tenantId: "university-a", subjectId: "registrar-1", principal }, () =>
    service.registerTermDependency("calendar-1", "T1", { dependencyType: "assessment", dependencyId: "assessment-1" })),
    /assessment is not linked to a course offering in this academic term/);
  assert.equal(calls.dependencyInserts.length, 0);
});

test("manual term dependencies fail closed when a domain has no integrated tenant record adapter", async () => {
  const existing = { _id: "calendar-1", tenantId: "university-a", status: "published", terms: [{ code: "T1", status: "scheduled" }] };
  const { context, calls, service, principal } = setup(existing);
  await assert.rejects(context.run({ tenantId: "university-a", subjectId: "registrar-1", principal }, () =>
    service.registerTermDependency("calendar-1", "T1", { dependencyType: "attendance", dependencyId: "attendance-42" })),
    /Manual registration for attendance is not supported/);
  assert.equal(calls.dependencyInserts.length, 0);
});

test("manual term dependency endpoint rejects domains already managed by transactional adapters", async () => {
  const existing = { _id: "calendar-1", tenantId: "university-a", status: "published", terms: [{ code: "T1", status: "scheduled" }] };
  const { context, calls, service, principal } = setup(existing);
  for (const dependencyType of ["course-offering", "enrolment"]) {
    await assert.rejects(context.run({ tenantId: "university-a", subjectId: "registrar-1", principal }, () =>
      service.registerTermDependency("calendar-1", "T1", { dependencyType, dependencyId: "real-domain-record" })),
      /is not supported/);
  }
  assert.equal(calls.dependencyInserts.length, 0);
});
