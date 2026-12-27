const test = require("node:test");
const assert = require("node:assert/strict");
const { ConflictException, ForbiddenException } = require("@nestjs/common");
const { TenantContextService } = require("../dist/tenancy/tenant-context.service");
const { AuthorizationService } = require("../dist/authorization/authorization.service");
const { NoticesService } = require("../dist/notifications/notices.service");

const grants = [
  "communications.notice.create", "communications.notice.read", "communications.notice.update",
  "communications.notice.schedule", "communications.notice.publish", "communications.notice.withdraw"
];

function setup(permissions = grants, resolveAudience = async () => ["student-1"]) {
  const context = new TenantContextService();
  const records = new Map();
  const audiences = new Map();
  const calls = { inserts: [], updates: [], events: [], queries: [], audienceResolutions: [] };
  const session = { id: "notice-transaction" };
  const collection = {
    insertOne: async (document, activeSession) => {
      records.set(document._id, document);
      calls.inserts.push({ document, session: activeSession });
      return { acknowledged: true };
    },
    findOne: async (filter, activeSession) => {
      calls.queries.push({ filter, session: activeSession });
      const value = records.get(filter._id);
      return value ?? null;
    },
    updateOne: async (filter, update, activeSession) => {
      const current = records.get(filter._id);
      if (!current || current.status !== filter.status || current.updatedAt.getTime() !== filter.updatedAt.getTime()) {
        return { matchedCount: 0, modifiedCount: 0 };
      }
      Object.assign(current, update.$set);
      calls.updates.push({ filter, update, session: activeSession });
      return { matchedCount: 1, modifiedCount: 1 };
    },
    find: filter => ({
      sort: () => ({ limit: () => ({ toArray: async () => {
        calls.queries.push({ filter });
        return [...records.values()];
      }})})
    })
  };
  const audienceCollection = {
    findOne: async (filter, activeSession) => {
      calls.queries.push({ filter, session: activeSession, collection: "tenant_notice_audiences" });
      return audiences.get(filter.noticeId) ?? null;
    }
  };
  const mongo = { withTransaction: async operation => operation(session) };
  const outbox = { append: async (event, activeSession) => {
    calls.events.push({ event, session: activeSession });
    return "notice-outbox-1";
  }};
  const audienceRecipients = { resolve: async (audience, activeSession) => {
    calls.audienceResolutions.push({ audience, session: activeSession });
    return resolveAudience(audience, activeSession);
  }};
  const service = new NoticesService(
    mongo, context, new AuthorizationService(context),
    { forCollection: name => {
      if (name === "tenant_notices") return collection;
      if (name === "tenant_notice_audiences") return audienceCollection;
      assert.fail(`Unexpected collection: ${name}`);
    }},
    outbox, audienceRecipients
  );
  const principal = { subjectId: "comms-admin", tenantIds: ["university-a"], permissions };
  const run = operation => context.run({
    tenantId: "university-a", subjectId: "comms-admin", principal
  }, operation);
  const setAudience = noticeId => audiences.set(noticeId, {
    _id: "audience-policy-1", tenantId: "university-a", noticeId,
    matchMode: "any", roleCodes: ["student"], cohortIds: [], userIds: [],
    createdBy: "comms-admin", updatedBy: "comms-admin", createdAt: new Date(), updatedAt: new Date()
  });
  return { calls, records, audiences, service, principal, run, session, setAudience };
}

test("creates a tenant-owned draft and outbox event in one transaction", async () => {
  const { calls, service, run, session } = setup();
  const result = await run(() => service.create({ title: "Campus update", body: "Important information for students." }));
  assert.equal(result.tenantId, "university-a");
  assert.equal(result.status, "draft");
  assert.equal(calls.inserts.length, 1);
  assert.equal(calls.inserts[0].session, session);
  assert.equal(calls.events[0].event.eventType, "communications.notice.created");
  assert.equal(calls.events[0].session, session);
});

test("schedules a draft with compare-and-set and transactional outbox", async () => {
  const { calls, service, run, session, setAudience } = setup();
  const draft = await run(() => service.create({ title: "Exam timetable", body: "Read the timetable before exams." }));
  const scheduledAt = new Date(Date.now() + 60_000).toISOString();
  setAudience(draft._id);
  const scheduled = await run(() => service.schedule(draft._id, {
    scheduledAt, expectedUpdatedAt: draft.updatedAt.toISOString()
  }));
  assert.equal(scheduled.status, "scheduled");
  assert.equal(scheduled.scheduledAt.toISOString(), scheduledAt);
  assert.equal(calls.updates.length, 1);
  assert.equal(calls.updates[0].session, session);
  assert.equal(calls.events[1].event.eventType, "communications.notice.scheduled");
  assert.equal(calls.events[1].event.payload.audiencePolicyId, "audience-policy-1");
  assert.equal(calls.audienceResolutions.length, 1);
  assert.equal(calls.audienceResolutions[0].session, session);
});

test("publishes drafts and withdraws published notices with explicit lifecycle events", async () => {
  const { calls, service, run, setAudience } = setup();
  const draft = await run(() => service.create({ title: "Library hours", body: "Extended library opening hours." }));
  setAudience(draft._id);
  const published = await run(() => service.publish(draft._id, { expectedUpdatedAt: draft.updatedAt.toISOString() }));
  assert.equal(published.status, "published");
  assert.equal(calls.audienceResolutions.length, 1);
  assert.equal(calls.events[1].event.payload.audiencePolicyId, "audience-policy-1");
  const withdrawn = await run(() => service.withdraw(draft._id, { expectedUpdatedAt: published.updatedAt.toISOString() }));
  assert.equal(withdrawn.status, "withdrawn");
  assert.deepEqual(calls.events.map(item => item.event.eventType), [
    "communications.notice.created", "communications.notice.published", "communications.notice.withdrawn"
  ]);
});

test("rejects stale transitions and missing lifecycle grants without writes", async () => {
  const stale = setup();
  const draft = await stale.run(() => stale.service.create({ title: "Service notice", body: "Scheduled maintenance." }));
  await assert.rejects(stale.run(() => stale.service.publish(draft._id, {
    expectedUpdatedAt: "2026-01-01T00:00:00.000Z"
  })), ConflictException);
  assert.equal(stale.calls.updates.length, 0);

  const denied = setup(["communications.notice.read"]);
  await assert.rejects(denied.run(() => denied.service.create({
    title: "Unauthorized notice", body: "Must not be created."
  })), ForbiddenException);
  assert.equal(denied.calls.inserts.length, 0);
  assert.equal(denied.calls.events.length, 0);
});


test("fails closed when a notice has no explicit audience policy", async () => {
  const { calls, service, run } = setup();
  const draft = await run(() => service.create({ title: "Campus closure", body: "The campus will be closed." }));
  await assert.rejects(run(() => service.schedule(draft._id, {
    scheduledAt: new Date(Date.now() + 60_000).toISOString(),
    expectedUpdatedAt: draft.updatedAt.toISOString()
  })), /explicit audience policy is required/);
  await assert.rejects(run(() => service.publish(draft._id, {
    expectedUpdatedAt: draft.updatedAt.toISOString()
  })), /explicit audience policy is required/);
  assert.equal(calls.updates.length, 0);
  assert.deepEqual(calls.events.map(item => item.event.eventType), ["communications.notice.created"]);
});

test("does not schedule or publish when recipient resolution fails closed", async () => {
  const unavailable = setup(grants, async () => { throw new Error("Cohort audience resolution is unavailable."); });
  const draft = await unavailable.run(() => unavailable.service.create({ title: "Cohort notice", body: "Cohort-only announcement." }));
  unavailable.setAudience(draft._id);
  await assert.rejects(unavailable.run(() => unavailable.service.schedule(draft._id, {
    scheduledAt: new Date(Date.now() + 60_000).toISOString(),
    expectedUpdatedAt: draft.updatedAt.toISOString()
  })), /Cohort audience resolution is unavailable/);
  await assert.rejects(unavailable.run(() => unavailable.service.publish(draft._id, {
    expectedUpdatedAt: draft.updatedAt.toISOString()
  })), /Cohort audience resolution is unavailable/);
  assert.equal(unavailable.calls.updates.length, 0);
  assert.deepEqual(unavailable.calls.events.map(item => item.event.eventType), ["communications.notice.created"]);
  assert.equal(unavailable.calls.audienceResolutions.length, 2);
});
