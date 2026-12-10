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

function setup(existing = []) {
  const context = new TenantContextService();
  const calls = { inserts: [], events: [], filters: [] };
  const collection = {
    find: (filter, session) => ({
      sort: (sort) => ({
        limit: (limit) => ({
          toArray: async () => { calls.filters.push({ filter, session, sort, limit }); return existing; }
        })
      })
    }),
    findOne: async (filter) => { calls.findOne = filter; return existing.find((item) => item._id === filter._id) ?? null; },
    insertOne: async (document, session) => { calls.inserts.push({ document, session }); }
  };
  const collections = { forCollection: (name) => {
    assert.equal(name, "academic_calendar_policies");
    return collection;
  } };
  const session = { id: "policy-session" };
  const mongo = { withTransaction: async (operation) => operation(session) };
  const outbox = { append: async (event, activeSession) => { calls.events.push({ event, session: activeSession }); } };
  const authorization = new AuthorizationService(context);
  const service = new AcademicCalendarPolicyService(mongo, context, authorization, outbox, collections);
  const principal = { subjectId: "registrar-1", tenantIds: ["university-a"], permissions: ["academic.calendar.policy.create", "academic.calendar.policy.read"] };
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
