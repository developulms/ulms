const test = require("node:test");
const assert = require("node:assert/strict");
const { TenantContextService } = require("../dist/tenancy/tenant-context.service");
const { AcademicTermDependencyService } = require("../dist/academic/academic-term-dependency.service");

function setup(calendar = null, existingDependency = null) {
  const context = new TenantContextService();
  const calls = { guardUpdates: [], guardInserts: [] };
  const calendars = {
    findOne: async (filter, session) => { calls.calendarFind = { filter, session }; return calendar; }
  };
  const guards = {
    findOne: async (filter, session) => { calls.guardFind = { filter, session }; return { _id: "university-a:calendar-1:T1", tenantId: "university-a", calendarId: "calendar-1", termCode: "T1", revision: 1, updatedAt: new Date() }; },
    insertOne: async (document, session) => { calls.guardInserts.push({ document, session }); },
    updateOne: async (filter, update, session) => { calls.guardUpdates.push({ filter, update, session }); return { modifiedCount: 1 }; }
  };
  const dependencies = {
    insertOne: async (document, session) => { calls.insert = { document, session }; },
    findOne: async (filter, session) => { calls.dependencyFind = { filter, session }; return existingDependency; },
    updateOne: async (filter, update, session) => { calls.update = { filter, update, session }; return { modifiedCount: 1 }; }
  };
  const collections = {
    forCollection: (name) => {
      if (name === "academic_calendars") return calendars;
      if (name === "academic_term_dependencies") return dependencies;
      if (name === "academic_term_dependency_guards") return guards;
      throw new Error("Unexpected collection " + name);
    }
  };
  const service = new AcademicTermDependencyService(context, collections);
  const session = { id: "dependency-session" };
  return { context, calls, service, session };
}

function calendar(status = "published", termStatus = "scheduled") {
  return {
    _id: "calendar-1", tenantId: "university-a", status,
    terms: [{ code: "T1", status: termStatus }]
  };
}

test("term dependency registration is tenant-attributed and uses the caller transaction", async () => {
  const { context, calls, service, session } = setup(calendar());
  const dependency = await context.run(
    { tenantId: "university-a", subjectId: "timetable-worker" },
    () => service.register({
      calendarId: "calendar-1", termCode: "T1",
      dependencyType: "timetable", dependencyId: "timetable-42"
    }, session)
  );
  assert.equal(dependency.tenantId, "university-a");
  assert.equal(dependency.createdBy, "timetable-worker");
  assert.equal(dependency.status, "active");
  assert.deepEqual(calls.calendarFind, { filter: { _id: "calendar-1" }, session });
  assert.equal(calls.insert.session, session);
  assert.equal(calls.insert.document.dependencyType, "timetable");
  assert.deepEqual(calls.guardFind.filter, { _id: "university-a:calendar-1:T1" });
  assert.equal(calls.guardUpdates[0].session, session);
  assert.deepEqual(calls.guardUpdates[0].filter, { _id: "university-a:calendar-1:T1" });
});

test("term dependency registration rejects missing calendars, unpublished calendars and terminal terms", async () => {
  const input = { calendarId: "calendar-1", termCode: "T1", dependencyType: "enrolment", dependencyId: "enrolment-1" };
  const missing = setup(null);
  await assert.rejects(
    missing.context.run({ tenantId: "university-a", subjectId: "registrar-1" }, () => missing.service.register(input, missing.session)),
    /Academic calendar was not found/
  );
  const unpublished = setup(calendar("draft"));
  await assert.rejects(
    unpublished.context.run({ tenantId: "university-a", subjectId: "registrar-1" }, () => unpublished.service.register(input, unpublished.session)),
    /published academic calendars/
  );
  const cancelled = setup(calendar("published", "cancelled"));
  await assert.rejects(
    cancelled.context.run({ tenantId: "university-a", subjectId: "registrar-1" }, () => cancelled.service.register(input, cancelled.session)),
    /cancelled or completed terms/
  );
});

test("term dependency release uses tenant scope, soft release and the caller transaction", async () => {
  const existing = {
    _id: "dependency-1", tenantId: "university-a", calendarId: "calendar-1",
    termCode: "T1", dependencyType: "timetable", dependencyId: "timetable-42",
    status: "active", createdBy: "timetable-worker", createdAt: new Date()
  };
  const { context, calls, service, session } = setup(calendar(), existing);
  await context.run(
    { tenantId: "university-a", subjectId: "timetable-worker" },
    () => service.release({
      calendarId: "calendar-1", termCode: "T1",
      dependencyType: "timetable", dependencyId: "timetable-42"
    }, session)
  );
  assert.deepEqual(calls.dependencyFind.filter, {
    calendarId: "calendar-1", termCode: "T1",
    dependencyType: "timetable", dependencyId: "timetable-42"
  });
  assert.equal(calls.dependencyFind.session, session);
  assert.deepEqual(calls.update.filter, { _id: "dependency-1", status: "active" });
  assert.equal(calls.update.update.$set.status, "released");
  assert.equal(calls.update.update.$set.releasedBy, "timetable-worker");
  assert.equal(calls.update.session, session);
  assert.equal(calls.guardUpdates[0].session, session);
  assert.deepEqual(calls.guardUpdates[0].filter, { _id: "university-a:calendar-1:T1" });
});


test("releaseIfRegistered is idempotent for legacy or already released dependencies", async () => {
  const missing = setup(calendar(), null);
  const input = { calendarId: "calendar-1", termCode: "T1", dependencyType: "enrolment", dependencyId: "legacy-enrollment" };
  const missingResult = await missing.context.run(
    { tenantId: "university-a", subjectId: "registrar-1" },
    () => missing.service.releaseIfRegistered(input, missing.session)
  );
  assert.equal(missingResult, false);
  assert.equal(missing.calls.update, undefined);

  const released = {
    _id: "dependency-2", tenantId: "university-a", calendarId: "calendar-1",
    termCode: "T1", dependencyType: "enrolment", dependencyId: "enrollment-2",
    status: "released", createdBy: "registrar-1", createdAt: new Date()
  };
  const alreadyReleased = setup(calendar(), released);
  const releasedResult = await alreadyReleased.context.run(
    { tenantId: "university-a", subjectId: "registrar-1" },
    () => alreadyReleased.service.releaseIfRegistered({ ...input, dependencyId: "enrollment-2" }, alreadyReleased.session)
  );
  assert.equal(releasedResult, false);
  assert.equal(alreadyReleased.calls.update, undefined);
});

test("all dependency writer entry points reject malformed identities before database access", async () => {
  const invalidInputs = [
    null,
    {},
    { calendarId: "   ", termCode: "T1", dependencyType: "timetable", dependencyId: "record-1" },
    { calendarId: "calendar-1", termCode: "T1", dependencyType: "timetable", dependencyId: "  " },
    { calendarId: "calendar-1", termCode: "T1", dependencyType: "unknown", dependencyId: "record-1" },
    { calendarId: "calendar-1", termCode: "invalid term", dependencyType: "timetable", dependencyId: "record-1" },
    { calendarId: "x".repeat(129), termCode: "T1", dependencyType: "timetable", dependencyId: "record-1" },
    { calendarId: "calendar-1", termCode: "T1", dependencyType: "timetable", dependencyId: "x".repeat(129) }
  ];
  for (const input of invalidInputs) {
    const { context, calls, service, session } = setup(calendar());
    await context.run({ tenantId: "university-a", subjectId: "worker" }, async () => {
      await assert.rejects(service.register(input, session), /Academic term dependency identity is invalid/);
      await assert.rejects(service.releaseIfRegistered(input, session), /Academic term dependency identity is invalid/);
      await assert.rejects(service.release(input, session), /Academic term dependency identity is invalid/);
    });
    assert.equal(calls.calendarFind, undefined);
    assert.equal(calls.dependencyFind, undefined);
    assert.equal(calls.guardUpdates.length, 0);
    assert.equal(calls.insert, undefined);
    assert.equal(calls.update, undefined);
  }
});


test("term dependency identity rejects getters, inherited fields, symbols and unknown keys without invoking accessors", async () => {
  let getterInvoked = false;
  const accessor = {
    termCode: "T1",
    dependencyType: "timetable",
    dependencyId: "record-1"
  };
  Object.defineProperty(accessor, "calendarId", {
    enumerable: true,
    get() { getterInvoked = true; return "calendar-1"; }
  });
  const inherited = Object.assign(Object.create({ calendarId: "calendar-1" }), {
    termCode: "T1", dependencyType: "timetable", dependencyId: "record-1"
  });
  const unknown = {
    calendarId: "calendar-1", termCode: "T1",
    dependencyType: "timetable", dependencyId: "record-1", extra: true
  };
  const symbol = {
    calendarId: "calendar-1", termCode: "T1",
    dependencyType: "timetable", dependencyId: "record-1",
    [Symbol("unexpected")]: true
  };
  for (const input of [accessor, inherited, unknown, symbol]) {
    const { context, calls, service, session } = setup(calendar());
    await context.run({ tenantId: "university-a", subjectId: "worker" }, async () => {
      await assert.rejects(service.register(input, session), /Academic term dependency identity is invalid/);
      await assert.rejects(service.releaseIfRegistered(input, session), /Academic term dependency identity is invalid/);
      await assert.rejects(service.release(input, session), /Academic term dependency identity is invalid/);
    });
    assert.equal(calls.calendarFind, undefined);
    assert.equal(calls.dependencyFind, undefined);
    assert.equal(calls.guardUpdates.length, 0);
    assert.equal(calls.insert, undefined);
    assert.equal(calls.update, undefined);
  }
  assert.equal(getterInvoked, false);
});


test("dependency identity uses one immutable descriptor snapshot and never reads caller properties", async () => {
  const { context, calls, service, session } = setup(calendar());
  let getReads = 0;
  let descriptorReads = 0;
  const input = new Proxy({
    calendarId: "calendar-1",
    termCode: "T1",
    dependencyType: "timetable",
    dependencyId: "proxy-record"
  }, {
    get(target, property, receiver) {
      getReads += 1;
      throw new Error("caller-controlled get trap must not run");
    },
    getOwnPropertyDescriptor(target, property) {
      descriptorReads += 1;
      return Reflect.getOwnPropertyDescriptor(target, property);
    }
  });
  const result = await context.run(
    { tenantId: "university-a", subjectId: "worker" },
    () => service.register(input, session)
  );
  assert.equal(result.calendarId, "calendar-1");
  assert.equal(result.dependencyId, "proxy-record");
  assert.equal(getReads, 0);
  assert.equal(descriptorReads, 4);
  assert.equal(calls.insert.document.calendarId, "calendar-1");
  assert.equal(calls.insert.document.dependencyId, "proxy-record");
});

test("dependency identity rejects hostile ownKeys and descriptor reflection", async () => {
  const hostileInputs = [
    new Proxy({}, { ownKeys() { throw new Error("ownKeys trap"); } }),
    new Proxy({
      calendarId: "calendar-1", termCode: "T1",
      dependencyType: "timetable", dependencyId: "record-1"
    }, { getOwnPropertyDescriptor() { throw new Error("descriptor trap"); } })
  ];
  for (const input of hostileInputs) {
    const { context, calls, service, session } = setup(calendar());
    await context.run({ tenantId: "university-a", subjectId: "worker" }, async () => {
      await assert.rejects(service.register(input, session), /Academic term dependency identity is invalid/);
      await assert.rejects(service.releaseIfRegistered(input, session), /Academic term dependency identity is invalid/);
      await assert.rejects(service.release(input, session), /Academic term dependency identity is invalid/);
    });
    assert.equal(calls.calendarFind, undefined);
    assert.equal(calls.dependencyFind, undefined);
    assert.equal(calls.guardUpdates.length, 0);
    assert.equal(calls.insert, undefined);
    assert.equal(calls.update, undefined);
  }
});
