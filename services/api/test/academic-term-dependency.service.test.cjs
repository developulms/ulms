const test = require("node:test");
const assert = require("node:assert/strict");
const { AcademicTermDependencyService } = require("../dist/academic/academic-term-dependency.service");

function setup() {
  const session = { id: "term-dependency-session" };
  const tenant = { tenantId: "university-a", subjectId: "registrar-1" };
  const calendar = {
    _id: "calendar-2027",
    tenantId: tenant.tenantId,
    status: "published",
    terms: [{ code: "SEM1", status: "scheduled" }]
  };
  const dependencies = [];
  const guards = [];
  const calls = [];
  const collections = {
    forCollection(name) {
      if (name === "academic_calendars") {
        return {
          findOne: async (filter, usedSession) => {
            calls.push([name, "findOne", usedSession]);
            assert.deepEqual(filter, { _id: calendar._id });
            assert.equal(usedSession, session);
            return calendar;
          }
        };
      }
      if (name === "academic_term_dependency_guards") {
        return {
          findOne: async (filter, usedSession) => {
            calls.push([name, "findOne", usedSession]);
            assert.equal(usedSession, session);
            return guards.find(row => row._id === filter._id) ?? null;
          },
          insertOne: async (document, usedSession) => {
            calls.push([name, "insertOne", usedSession]);
            assert.equal(usedSession, session);
            guards.push(document);
          },
          updateOne: async (filter, update, usedSession) => {
            calls.push([name, "updateOne", usedSession]);
            assert.equal(usedSession, session);
            const row = guards.find(item => item._id === filter._id);
            if (!row) return { matchedCount: 0, modifiedCount: 0 };
            row.revision += update.$inc.revision;
            row.updatedAt = update.$set.updatedAt;
            return { matchedCount: 1, modifiedCount: 1 };
          }
        };
      }
      if (name === "academic_term_dependencies") {
        return {
          insertOne: async (document, usedSession) => {
            calls.push([name, "insertOne", usedSession]);
            assert.equal(usedSession, session);
            dependencies.push(document);
          },
          findOne: async (filter, usedSession) => {
            calls.push([name, "findOne", usedSession]);
            assert.equal(usedSession, session);
            return dependencies.find(row =>
              row.calendarId === filter.calendarId &&
              row.termCode === filter.termCode &&
              row.dependencyType === filter.dependencyType &&
              row.dependencyId === filter.dependencyId
            ) ?? null;
          },
          updateOne: async (filter, update, usedSession) => {
            calls.push([name, "updateOne", usedSession]);
            assert.equal(usedSession, session);
            const row = dependencies.find(item => item._id === filter._id && item.status === filter.status);
            if (!row) return { matchedCount: 0, modifiedCount: 0 };
            Object.assign(row, update.$set);
            return { matchedCount: 1, modifiedCount: 1 };
          }
        };
      }
      throw new Error("Unexpected collection: " + name);
    }
  };
  const tenantContext = { require: () => tenant };
  return {
    service: new AcademicTermDependencyService(tenantContext, collections),
    dependencies,
    guards,
    calls,
    session,
    calendar
  };
}

test("term dependency registration validates the published term and uses one transaction session", async () => {
  const { service, dependencies, guards, calls, session, calendar } = setup();
  const dependency = await service.register({
    calendarId: calendar._id,
    termCode: "SEM1",
    dependencyType: "assessment",
    dependencyId: "assessment-1"
  }, session);

  assert.equal(dependencies.length, 1);
  assert.equal(dependency.tenantId, "university-a");
  assert.equal(dependency.createdBy, "registrar-1");
  assert.equal(dependency.status, "active");
  assert.equal(guards.length, 1);
  assert.equal(guards[0].revision, 1);
  assert.ok(calls.length >= 5);
  assert.ok(calls.every(call => call[2] === session));
});

test("term dependency release is idempotent and advances the same term guard", async () => {
  const { service, dependencies, guards, session, calendar } = setup();
  const input = {
    calendarId: calendar._id,
    termCode: "SEM1",
    dependencyType: "attendance",
    dependencyId: "attendance-register-1"
  };
  await service.register(input, session);
  const revisionAfterRegistration = guards[0].revision;

  await service.release(input, session);
  assert.equal(dependencies[0].status, "released");
  assert.equal(dependencies[0].releasedBy, "registrar-1");
  assert.ok(dependencies[0].releasedAt instanceof Date);
  assert.equal(guards[0].revision, revisionAfterRegistration + 1);

  const revisionAfterRelease = guards[0].revision;
  await service.release(input, session);
  assert.equal(guards[0].revision, revisionAfterRelease);
});

test("term dependency releaseIfRegistered tolerates legacy records with no registry entry", async () => {
  const { service, dependencies, guards, session } = setup();
  const released = await service.releaseIfRegistered({
    calendarId: "calendar-2027",
    termCode: "SEM1",
    dependencyType: "enrolment",
    dependencyId: "legacy-enrolment-1"
  }, session);
  assert.equal(released, false);
  assert.equal(dependencies.length, 0);
  assert.equal(guards.length, 0);
});

test("term dependency identity rejects accessor-backed and extra-property objects before database access", async () => {
  const { service, calls, session } = setup();
  const hostile = {
    calendarId: "calendar-2027",
    termCode: "SEM1",
    dependencyType: "assessment",
    get dependencyId() { throw new Error("must not execute"); }
  };
  await assert.rejects(service.register(hostile, session), /identity is invalid/);
  assert.equal(calls.length, 0);

  await assert.rejects(service.register({
    calendarId: "calendar-2027",
    termCode: "SEM1",
    dependencyType: "assessment",
    dependencyId: "assessment-1",
    unexpected: true
  }, session), /identity is invalid/);
  assert.equal(calls.length, 0);
});

test("term dependency registry accepts every declared domain type with the caller transaction", async () => {
  const supportedTypes = [
    "timetable",
    "course-offering",
    "enrolment",
    "attendance",
    "assessment",
    "finance"
  ];

  for (const [index, dependencyType] of supportedTypes.entries()) {
    const { service, dependencies, guards, calls, session, calendar } = setup();
    const dependencyId = "domain-record-" + index;

    const registered = await service.register({
      calendarId: calendar._id,
      termCode: "SEM1",
      dependencyType,
      dependencyId
    }, session);

    assert.equal(registered.dependencyType, dependencyType);
    assert.equal(registered.dependencyId, dependencyId);
    assert.equal(dependencies.length, 1);
    assert.equal(dependencies[0].status, "active");
    assert.equal(guards.length, 1);
    assert.equal(guards[0].revision, 1);
    assert.ok(calls.length > 0);
    assert.ok(calls.every(call => call[2] === session));

    await service.release({
      calendarId: calendar._id,
      termCode: "SEM1",
      dependencyType,
      dependencyId
    }, session);

    assert.equal(dependencies[0].status, "released");
    assert.equal(guards[0].revision, 2);
  }
});

test("term dependency registry rejects undeclared domain types before database access", async () => {
  const { service, calls, session } = setup();

  await assert.rejects(service.register({
    calendarId: "calendar-2027",
    termCode: "SEM1",
    dependencyType: "financial-adjustment",
    dependencyId: "unsupported-1"
  }, session), /identity is invalid/);

  assert.equal(calls.length, 0);
});
