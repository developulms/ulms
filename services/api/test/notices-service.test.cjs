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

function setup(permissions = grants) {
  const context = new TenantContextService();
  const records = new Map();
  const calls = { inserts: [], updates: [], events: [], queries: [] };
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
  const mongo = { withTransaction: async operation => operation(session) };
  const outbox = { append: async (event, activeSession) => {
    calls.events.push({ event, session: activeSession });
    return "notice-outbox-1";
  }};
  const service = new NoticesService(
    mongo, context, new AuthorizationService(context),
    { forCollection: name => {
      assert.equal(name, "tenant_notices");
      return collection;
    }},
    outbox
  );
  const principal = { subjectId: "comms-admin", tenantIds: ["university-a"], permissions };
  const run = operation => context.run({
    tenantId: "university-a", subjectId: "comms-admin", principal
  }, operation);
  return { calls, records, service, principal, run, session };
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
  const { calls, service, run, session } = setup();
  const draft = await run(() => service.create({ title: "Exam timetable", body: "Read the timetable before exams." }));
  const scheduledAt = new Date(Date.now() + 60_000).toISOString();
  const scheduled = await run(() => service.schedule(draft._id, {
    scheduledAt, expectedUpdatedAt: draft.updatedAt.toISOString()
  }));
  assert.equal(scheduled.status, "scheduled");
  assert.equal(scheduled.scheduledAt.toISOString(), scheduledAt);
  assert.equal(calls.updates.length, 1);
  assert.equal(calls.updates[0].session, session);
  assert.equal(calls.events[1].event.eventType, "communications.notice.scheduled");
});

test("publishes drafts and withdraws published notices with explicit lifecycle events", async () => {
  const { calls, service, run } = setup();
  const draft = await run(() => service.create({ title: "Library hours", body: "Extended library opening hours." }));
  const published = await run(() => service.publish(draft._id, { expectedUpdatedAt: draft.updatedAt.toISOString() }));
  assert.equal(published.status, "published");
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
