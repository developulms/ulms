const test = require("node:test");
const assert = require("node:assert/strict");
const { ConflictException, ForbiddenException } = require("@nestjs/common");
const { TenantContextService } = require("../dist/tenancy/tenant-context.service");
const { AuthorizationService } = require("../dist/authorization/authorization.service");
const { NoticeAudiencesService } = require("../dist/notifications/audiences.service");

const grants = ["communications.audience.read", "communications.audience.manage"];

function setup(permissions = grants) {
  const context = new TenantContextService();
  const notices = new Map([["notice-001", {
    _id: "notice-001", tenantId: "university-a", status: "draft"
  }]]);
  const audiences = new Map();
  const calls = { inserts: [], updates: [], events: [] };
  const session = { id: "audience-transaction" };
  const noticeCollection = {
    findOne: async filter => notices.get(filter._id) ?? null
  };
  const audienceCollection = {
    findOne: async filter => { const row = audiences.get(filter.noticeId); return row ? structuredClone(row) : null; },
    insertOne: async (document, activeSession) => {
      audiences.set(document.noticeId, structuredClone(document));
      calls.inserts.push({ document, session: activeSession });
      return { acknowledged: true };
    },
    updateOne: async (filter, update, activeSession) => {
      const current = audiences.get(filter.noticeId);
      if (!current || current._id !== filter._id || current.updatedAt.getTime() !== filter.updatedAt.getTime()) {
        return { matchedCount: 0, modifiedCount: 0 };
      }
      Object.assign(current, update.$set);
      calls.updates.push({ filter, update, session: activeSession });
      return { matchedCount: 1, modifiedCount: 1 };
    }
  };
  const mongo = { withTransaction: async operation => operation(session) };
  const outbox = { append: async (event, activeSession) => {
    calls.events.push({ event, session: activeSession });
    return "audience-event-1";
  }};
  const service = new NoticeAudiencesService(
    mongo, context, new AuthorizationService(context),
    { forCollection: name => name === "tenant_notices" ? noticeCollection : audienceCollection },
    outbox
  );
  const principal = { subjectId: "comms-admin", tenantIds: ["university-a"], permissions };
  const run = operation => context.run({
    tenantId: "university-a", subjectId: "comms-admin", principal
  }, operation);
  return { service, run, calls, audiences, notices, session };
}

const input = {
  matchMode: "all",
  roleCodes: ["student"],
  cohortIds: ["cohort-2026-a"],
  userIds: [],
  expectedUpdatedAt: null
};

test("creates a tenant-bound audience policy and transactional outbox event", async () => {
  const { service, run, calls, session } = setup();
  const result = await run(() => service.set("notice-001", input));
  assert.equal(result.tenantId, "university-a");
  assert.equal(result.noticeId, "notice-001");
  assert.equal(result.matchMode, "all");
  assert.equal(calls.inserts.length, 1);
  assert.equal(calls.inserts[0].session, session);
  assert.equal(calls.events[0].event.eventType, "communications.audience.created");
  assert.equal(calls.events[0].session, session);
});

test("replaces audience policy only with the current version", async () => {
  const { service, run, calls } = setup();
  const created = await run(() => service.set("notice-001", input));
  const updated = await run(() => service.set("notice-001", {
    ...input, matchMode: "any", userIds: ["student-123"],
    expectedUpdatedAt: created.updatedAt.toISOString()
  }));
  assert.equal(updated.matchMode, "any");
  assert.deepEqual(updated.userIds, ["student-123"]);
  assert.equal(calls.updates.length, 1);
  await assert.rejects(run(() => service.set("notice-001", {
    ...input, expectedUpdatedAt: created.updatedAt.toISOString()
  })), ConflictException);
});

test("rejects missing notices, published notices and missing grants without writes", async () => {
  const missing = setup();
  await assert.rejects(missing.run(() => missing.service.set("unknown", input)));
  assert.equal(missing.calls.inserts.length, 0);

  const published = setup();
  published.notices.get("notice-001").status = "published";
  await assert.rejects(published.run(() => published.service.set("notice-001", input)), ConflictException);
  assert.equal(published.calls.inserts.length, 0);

  const noGrant = setup(["communications.audience.read"]);
  await assert.rejects(noGrant.run(() => noGrant.service.set("notice-001", input)), ForbiddenException);
  assert.equal(noGrant.calls.inserts.length, 0);
});
