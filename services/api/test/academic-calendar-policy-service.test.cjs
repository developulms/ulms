const test = require("node:test");
const assert = require("node:assert/strict");
const { TenantContextService } = require("../dist/tenancy/tenant-context.service");
const { AuthorizationService } = require("../dist/authorization/authorization.service");
const { AcademicCalendarPolicyService } = require("../dist/academic/policies/academic-calendar-policy.service");

function payload() {
  return {
    policyCode: "STANDARD", name: "Standard policy", timezone: "Europe/Amsterdam",
    effectiveFrom: "2026-01-01T00:00:00.000Z", effectiveTo: null,
    academicYearBoundary: { month: 9, day: 1 },
    termRules: { minimumTerms: 2, maximumTerms: 4, minimumDurationDays: 30, maximumDurationDays: 180, minimumGapDays: 0, maximumGapDays: 30 },
    registrationWindowDays: 30, examinationWindowDays: 14, holidays: []
  };
}

function setup(existing = [], auditRows = []) {
  const context = new TenantContextService();
  const calls = { inserts: [], events: [], filters: [], guardInserts: [], guardUpdates: [], audits: [], auditQueries: [] };
  let guardDocument = existing.some((item) => item.status === "draft")
    ? { _id: "university-a:STANDARD", tenantId: "university-a", policyCode: "STANDARD", revision: 0, updatedAt: new Date() }
    : null;
  const collection = {
    find: (filter, session) => {
      let sortSpec;
      let limitValue;
      const cursor = {
        sort: (sort) => { sortSpec = sort; return cursor; },
        limit: (limit) => { limitValue = limit; return cursor; },
        toArray: async () => {
          calls.filters.push({ filter, session, sort: sortSpec, limit: limitValue });
          const matches = (item) => Object.entries(filter).every(([key, value]) => {
            if (key === "$or") return value.some((clause) => Object.entries(clause).every(([field, condition]) => {
              if (condition === null) return item[field] === null;
              if (condition && condition.$gt !== undefined) return item[field] > condition.$gt;
              if (condition && condition.$lt !== undefined) return item[field] < condition.$lt;
              return item[field] === condition;
            }));
            if (value && typeof value === "object" && value.$lt !== undefined) return item[key] < value.$lt;
            if (value && typeof value === "object" && value.$gt !== undefined) return item[key] > value.$gt;
            return item[key] === value;
          });
          const rows = existing.filter(matches);
          return limitValue === undefined ? rows : rows.slice(0, limitValue);
        }
      };
      return cursor;
    },
    findOne: async (filter) => { calls.findOne = filter; return existing.find((item) => item._id === filter._id) ?? null; },
    insertOne: async (document, session) => { calls.inserts.push({ document, session }); },
    updateOne: async (filter, update, session) => { calls.policyUpdate = { filter, update, session }; return { modifiedCount: 1 }; }
  };
  const auditCollection = {
    insertOne: async (document, session) => { calls.audits.push({ document, session }); },
    find: (filter) => {
      let sortSpec;
      let limitValue;
      const cursor = {
        sort: (sort) => { sortSpec = sort; return cursor; },
        limit: (limit) => { limitValue = limit; return cursor; },
        toArray: async () => {
          calls.auditQueries.push({ filter, sort: sortSpec, limit: limitValue });
          return auditRows.slice(0, limitValue);
        }
      };
      return cursor;
    }
  };
  const guards = {
    findOne: async () => guardDocument,
    insertOne: async (document, session) => { calls.guardInserts.push({ document, session }); guardDocument = document; },
    updateOne: async (filter, update, session) => { calls.guardUpdates.push({ filter, update, session }); return { modifiedCount: 1 }; }
  };
  const collections = { forCollection: (name) => {
    if (name === "academic_calendar_policies") return collection;
    if (name === "academic_calendar_policy_audit") return auditCollection;
    if (name === "academic_calendar_policy_guards") return guards;
    throw new Error("Unexpected collection " + name);
  } };
  const session = { id: "policy-session" };
  const mongo = { withTransaction: async (operation) => operation(session) };
  const outbox = { append: async (event, activeSession) => { calls.events.push({ event, session: activeSession }); } };
  const authorization = new AuthorizationService(context);
  const service = new AcademicCalendarPolicyService(mongo, context, authorization, outbox, collections);
  const principal = { subjectId: "registrar-1", tenantIds: ["university-a"], permissions: ["academic.calendar.policy.create", "academic.calendar.policy.read", "academic.calendar.policy.publish", "academic.calendar.policy.update", "academic.calendar.policy.audit.read", "academic.calendar.policy.retire"] };
  return { context, calls, service, principal, session };
}

test("policy draft creation assigns next tenant-scoped version and commits outbox atomically", async () => {
  const prior = { _id: "p1", tenantId: "university-a", policyCode: "STANDARD", version: 3 };
  const { context, calls, service, principal, session } = setup([prior]);
  const policy = await context.run({ tenantId: "university-a", subjectId: "registrar-1", principal }, () => service.createDraft(payload()));
  assert.equal(policy.tenantId, "university-a");
  assert.equal(policy.version, 4);
  assert.equal(policy.status, "draft");
  assert.equal(calls.inserts.length, 1);
  assert.equal(calls.inserts[0].session, session);
  assert.equal(calls.audits.length, 1);
  assert.equal(calls.audits[0].document.action, "draft-created");
  assert.equal(calls.audits[0].document.actorId, "registrar-1");
  assert.equal(calls.audits[0].document.policyId, policy._id);
  assert.equal(calls.audits[0].session, session);
  assert.equal(calls.guardInserts.length, 1);
  assert.equal(calls.guardInserts[0].session, session);
  assert.equal(calls.events.length, 1);
  assert.equal(calls.events[0].event.eventType, "academic.calendar.policy.draft-created");
  assert.equal(calls.events[0].session, session);
});

test("policy list is bounded and tenant scoped", async () => {
  const { context, calls, service, principal } = setup();
  const rows = await context.run({ tenantId: "university-a", subjectId: "registrar-1", principal }, () => service.list("STANDARD", "draft", 10));
  assert.deepEqual(rows, []);
  assert.deepEqual(calls.filters[0].filter, { policyCode: "STANDARD", status: "draft" });
  await assert.rejects(context.run({ tenantId: "university-a", subjectId: "registrar-1", principal }, () => service.list(undefined, undefined, 101)), /between 1 and 100/);
});

test("policy read cannot cross tenant scope because repository adds trusted tenant predicate", async () => {
  const { context, calls, service, principal } = setup();
  await assert.rejects(context.run({ tenantId: "university-a", subjectId: "registrar-1", principal }, () => service.getById("foreign-id")), /Academic calendar policy was not found/);
  assert.deepEqual(calls.findOne, { _id: "foreign-id" });
});

test("policy publication serializes by tenant/code and emits an atomic outbox event", async () => {
  const draft = {
    _id: "draft-1", tenantId: "university-a", policyCode: "STANDARD", version: 2,
    name: "Standard policy", status: "draft", timezone: "Europe/Amsterdam",
    effectiveFrom: new Date("2027-01-01T00:00:00.000Z"), effectiveTo: new Date("2027-12-31T23:59:59.000Z"),
    academicYearBoundary: { month: 9, day: 1 },
    termRules: { minimumTerms: 2, maximumTerms: 4, minimumDurationDays: 30, maximumDurationDays: 180, minimumGapDays: 0, maximumGapDays: 30 },
    registrationWindowDays: 30, examinationWindowDays: 14, holidays: [], createdBy: "registrar-1", createdAt: new Date()
  };
  const { context, calls, service, principal, session } = setup([draft]);
  const published = await context.run({ tenantId: "university-a", subjectId: "registrar-1", principal }, () => service.publish("draft-1"));
  assert.equal(published.status, "published");
  assert.ok(published.publishedAt instanceof Date);
  assert.equal(calls.guardUpdates.length, 1);
  assert.equal(calls.guardUpdates[0].session, session);
  assert.equal(calls.guardUpdates[0].update.$inc.revision, 1);
  assert.equal(calls.policyUpdate.update.$set.status, "published");
  assert.equal(calls.policyUpdate.session, session);
  assert.equal(calls.audits.length, 1);
  assert.equal(calls.audits[0].document.action, "published");
  assert.equal(calls.audits[0].document.policyId, "draft-1");
  assert.equal(calls.audits[0].session, session);
  assert.equal(calls.events.at(-1).event.eventType, "academic.calendar.policy.published");
  assert.equal(calls.events.at(-1).session, session);
});

test("policy publication rejects an overlapping published effective period", async () => {
  const draft = {
    _id: "draft-2", tenantId: "university-a", policyCode: "STANDARD", version: 2,
    name: "Second policy", status: "draft", timezone: "Europe/Amsterdam",
    effectiveFrom: new Date("2027-06-01T00:00:00.000Z"), effectiveTo: null,
    academicYearBoundary: { month: 9, day: 1 },
    termRules: { minimumTerms: 2, maximumTerms: 4, minimumDurationDays: 30, maximumDurationDays: 180, minimumGapDays: 0, maximumGapDays: 30 },
    registrationWindowDays: 30, examinationWindowDays: 14, holidays: [], createdBy: "registrar-1", createdAt: new Date()
  };
  const prior = {
    ...draft, _id: "published-1", version: 1, status: "published",
    effectiveFrom: new Date("2027-01-01T00:00:00.000Z"),
    effectiveTo: new Date("2027-12-31T23:59:59.000Z")
  };
  const { context, calls, service, principal } = setup([draft, prior]);
  await assert.rejects(
    context.run({ tenantId: "university-a", subjectId: "registrar-1", principal }, () => service.publish("draft-2")),
    /overlaps an already published version/
  );
  assert.equal(calls.policyUpdate, undefined);
});


test("draft policy editing uses tenant-scoped optimistic concurrency and atomic outbox", async () => {
  const createdAt = new Date("2026-01-01T00:00:00.000Z");
  const draft = {
    _id: "editable-1", tenantId: "university-a", policyCode: "STANDARD", version: 1,
    ...payload(), effectiveFrom: new Date(payload().effectiveFrom), effectiveTo: null,
    status: "draft", createdBy: "registrar-1", createdAt, updatedAt: createdAt
  };
  const { context, calls, service, principal, session } = setup([draft]);
  const expectedUpdatedAt = createdAt.toISOString();
  const updated = await context.run(
    { tenantId: "university-a", subjectId: "registrar-1", principal },
    () => service.updateDraft("editable-1", { ...payload(), name: "Revised policy" }, expectedUpdatedAt)
  );
  assert.equal(updated.name, "Revised policy");
  assert.ok(updated.updatedAt.getTime() > createdAt.getTime());
  assert.deepEqual(calls.policyUpdate.filter, {
    _id: "editable-1", status: "draft", updatedAt: createdAt
  });
  assert.equal(calls.policyUpdate.session, session);
  assert.equal(calls.audits.length, 1);
  assert.equal(calls.audits[0].document.action, "draft-updated");
  assert.equal(calls.audits[0].document.previousUpdatedAt, createdAt);
  assert.equal(calls.audits[0].document.resultingUpdatedAt, updated.updatedAt);
  assert.equal(calls.audits[0].session, session);
  assert.equal(calls.events.at(-1).event.eventType, "academic.calendar.policy.draft-updated");
  assert.equal(calls.events.at(-1).session, session);
});

test("draft policy editing rejects stale versions, published policies and policy-code changes", async () => {
  const createdAt = new Date("2026-01-01T00:00:00.000Z");
  const draft = {
    _id: "editable-2", tenantId: "university-a", policyCode: "STANDARD", version: 1,
    ...payload(), effectiveFrom: new Date(payload().effectiveFrom), effectiveTo: null,
    status: "draft", createdBy: "registrar-1", createdAt, updatedAt: createdAt
  };
  const { context, service, principal, calls } = setup([draft]);
  const run = (input, token) => context.run(
    { tenantId: "university-a", subjectId: "registrar-1", principal },
    () => service.updateDraft("editable-2", input, token)
  );
  await assert.rejects(run(payload(), "2026-01-02T00:00:00.000Z"), /changed; reload/);
  await assert.rejects(run({ ...payload(), policyCode: "OTHER" }, createdAt.toISOString()), /policyCode is immutable/);
  assert.equal(calls.events.length, 0);
  const published = { ...draft, status: "published" };
  const second = setup([published]);
  await assert.rejects(
    second.context.run(
      { tenantId: "university-a", subjectId: "registrar-1", principal: second.principal },
      () => second.service.updateDraft("editable-2", payload(), createdAt.toISOString())
    ),
    /Only a draft academic calendar policy can be edited/
  );
});

test("legacy draft without updatedAt uses createdAt for its first compare-and-set", async () => {
  const createdAt = new Date("2026-02-01T00:00:00.000Z");
  const legacyDraft = {
    _id: "legacy-draft", tenantId: "university-a", policyCode: "STANDARD", version: 1,
    ...payload(), effectiveFrom: new Date(payload().effectiveFrom), effectiveTo: null,
    status: "draft", createdBy: "registrar-1", createdAt
  };
  const { context, calls, service, principal } = setup([legacyDraft]);
  const updated = await context.run(
    { tenantId: "university-a", subjectId: "registrar-1", principal },
    () => service.updateDraft("legacy-draft", payload(), createdAt.toISOString())
  );
  assert.ok(updated.updatedAt instanceof Date);
  assert.deepEqual(calls.policyUpdate.filter, {
    _id: "legacy-draft", status: "draft", updatedAt: { $exists: false }
  });
  assert.equal(calls.events.at(-1).event.eventType, "academic.calendar.policy.draft-updated");
});


test("policy audit history is permission-guarded, tenant scoped and stably cursor paginated", async () => {
  const policy = {
    _id: "policy-audit-1", tenantId: "university-a", policyCode: "STANDARD",
    version: 2, status: "published", ...payload(),
    effectiveFrom: new Date(payload().effectiveFrom), effectiveTo: null,
    createdBy: "registrar-1", createdAt: new Date("2026-01-01T00:00:00.000Z")
  };
  const rows = [
    { _id: "audit-9", tenantId: "university-a", policyId: policy._id, policyCode: "STANDARD", version: 2, action: "published", actorId: "registrar-1", occurredAt: new Date("2026-04-03T10:00:00.000Z") }
  ];
  const { context, calls, service, principal } = setup([policy], rows);
  const before = "2026-04-03T10:00:00.000Z";
  const result = await context.run(
    { tenantId: "university-a", subjectId: "registrar-1", principal },
    () => service.listAuditHistory(policy._id, 10, before, "audit-10")
  );
  assert.deepEqual(result, rows);
  assert.deepEqual(calls.auditQueries[0].filter, {
    policyId: policy._id,
    $or: [
      { occurredAt: { $lt: new Date(before) } },
      { occurredAt: new Date(before), _id: { $lt: "audit-10" } }
    ]
  });
  assert.deepEqual(calls.auditQueries[0].sort, { occurredAt: -1, _id: -1 });
  assert.equal(calls.auditQueries[0].limit, 10);
});

test("policy audit history rejects incomplete, noncanonical and oversized cursors", async () => {
  const policy = {
    _id: "policy-audit-2", tenantId: "university-a", policyCode: "STANDARD",
    version: 2, status: "published", ...payload(),
    effectiveFrom: new Date(payload().effectiveFrom), effectiveTo: null,
    createdBy: "registrar-1", createdAt: new Date("2026-01-01T00:00:00.000Z")
  };
  const { context, service, principal } = setup([policy]);
  const run = (limit, before, beforeId) => context.run(
    { tenantId: "university-a", subjectId: "registrar-1", principal },
    () => service.listAuditHistory(policy._id, limit, before, beforeId)
  );
  await assert.rejects(run(10, "2026-01-01T00:00:00.000Z", undefined), /requires both/);
  await assert.rejects(run(10, "2026-01-01", "audit-1"), /canonical ISO timestamp/);
  await assert.rejects(run(101, undefined, undefined), /between 1 and 100/);
});


test("published policy retirement uses guarded optimistic concurrency and atomic audit/outbox", async () => {
  const createdAt = new Date("2026-01-01T00:00:00.000Z");
  const published = {
    _id: "retire-1", tenantId: "university-a", policyCode: "STANDARD", version: 4,
    ...payload(), effectiveFrom: new Date(payload().effectiveFrom), effectiveTo: null,
    status: "published", createdBy: "registrar-1", createdAt, updatedAt: createdAt,
    publishedAt: new Date("2026-01-02T00:00:00.000Z")
  };
  const { context, calls, service, principal, session } = setup([published]);
  const retired = await context.run(
    { tenantId: "university-a", subjectId: "registrar-1", principal },
    () => service.retire("retire-1", "Institutional policy superseded after governance review.", createdAt.toISOString())
  );
  assert.equal(retired.status, "retired");
  assert.ok(retired.retiredAt instanceof Date);
  assert.ok(retired.updatedAt.getTime() > createdAt.getTime());
  assert.deepEqual(calls.guardInserts[0].document, {
    _id: "university-a:STANDARD", tenantId: "university-a", policyCode: "STANDARD",
    revision: 0, updatedAt: calls.guardInserts[0].document.updatedAt
  });
  assert.equal(calls.guardInserts[0].session, session);
  assert.equal(calls.guardUpdates[0].session, session);
  assert.deepEqual(calls.policyUpdate.filter, {
    _id: "retire-1", status: "published", updatedAt: createdAt
  });
  assert.equal(calls.policyUpdate.update.$set.status, "retired");
  assert.equal(calls.policyUpdate.session, session);
  assert.equal(calls.audits[0].document.action, "retired");
  assert.equal(calls.audits[0].document.reason, "Institutional policy superseded after governance review.");
  assert.equal(calls.audits[0].document.previousUpdatedAt, createdAt);
  assert.equal(calls.audits[0].document.resultingUpdatedAt, retired.updatedAt);
  assert.equal(calls.audits[0].session, session);
  assert.equal(calls.events.at(-1).event.eventType, "academic.calendar.policy.retired");
  assert.equal(calls.events.at(-1).session, session);
});

test("policy retirement rejects invalid reasons, stale versions and non-published policies", async () => {
  const createdAt = new Date("2026-01-01T00:00:00.000Z");
  const published = {
    _id: "retire-2", tenantId: "university-a", policyCode: "STANDARD", version: 1,
    ...payload(), effectiveFrom: new Date(payload().effectiveFrom), effectiveTo: null,
    status: "published", createdBy: "registrar-1", createdAt, updatedAt: createdAt
  };
  const { context, service, principal, calls } = setup([published]);
  const run = (reason, token) => context.run(
    { tenantId: "university-a", subjectId: "registrar-1", principal },
    () => service.retire("retire-2", reason, token)
  );
  await assert.rejects(run("too short", createdAt.toISOString()), /between 10 and 500/);
  await assert.rejects(run("A valid governance retirement reason.", "2026-01-02T00:00:00.000Z"), /changed; reload/);
  assert.equal(calls.policyUpdate, undefined);
  assert.equal(calls.audits.length, 0);
  assert.equal(calls.events.length, 0);

  const draft = { ...published, _id: "retire-draft", status: "draft" };
  const second = setup([draft]);
  await assert.rejects(
    second.context.run(
      { tenantId: "university-a", subjectId: "registrar-1", principal: second.principal },
      () => second.service.retire("retire-draft", "A valid governance retirement reason.", createdAt.toISOString())
    ),
    /Only a published/
  );
  assert.equal(second.calls.policyUpdate, undefined);
  assert.equal(second.calls.audits.length, 0);
  assert.equal(second.calls.events.length, 0);
});
