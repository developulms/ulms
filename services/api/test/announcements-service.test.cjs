const test = require("node:test");
const assert = require("node:assert/strict");
const { AnnouncementsService } = require("../dist/announcements/announcements.service");

function fixture(existing = null) {
  const context = { require: () => ({ tenantId: "tenant-a", subjectId: "operator-a" }) };
  const rows = new Map(existing ? [[existing._id, structuredClone(existing)]] : []);
  const events = [];
  const session = { id: "session" };
  const collection = {
    insertOne: async item => { rows.set(item._id, structuredClone(item)); },
    findOne: async filter => {
      const item = rows.get(filter._id);
      if (!item) return null;
      if (filter.version !== undefined && item.version !== filter.version) return null;
      return structuredClone(item);
    },
    find: filter => ({
      sort() { return this; },
      skip() { return this; },
      limit() { return this; },
      toArray: async () => [...rows.values()].filter(item => !filter.status || item.status === filter.status).map(item => structuredClone(item))
    }),
    countDocuments: async filter => [...rows.values()].filter(item => !filter.status || item.status === filter.status).length,
    updateOne: async (filter, update) => {
      const item = rows.get(filter._id);
      if (!item || item.version !== filter.version || item.status !== filter.status) return { modifiedCount: 0 };
      Object.assign(item, update.$set);
      item.version += update.$inc.version;
      rows.set(item._id, item);
      return { modifiedCount: 1 };
    }
  };
  const service = new AnnouncementsService(
    { withTransaction: callback => callback(session) }, context,
    { forCollection: () => collection },
    { append: async (event, usedSession) => { events.push({ event, usedSession }); } }
  );
  return { service, rows, events, session };
}
const base = { title: "Registration opens", body: "Registration begins Monday.", audience: [{ kind: "ROLE", tenantId: "tenant-a", targetId: "STUDENT" }] };

test("creates tenant-scoped drafts with transactional outbox evidence", async () => {
  const f = fixture();
  const result = await f.service.create(base);
  assert.equal(result.status, "DRAFT");
  assert.equal(result.version, 1);
  assert.equal(f.rows.get(result.id).tenantId, "tenant-a");
  assert.equal(f.events.length, 1);
  assert.equal(f.events[0].event.eventType, "communications.announcement.created");
  assert.equal(f.events[0].usedSession, f.session);
});

test("rejects cross-tenant audience and invalid public audience scopes", async () => {
  const f = fixture();
  await assert.rejects(f.service.create({ ...base, audience: [{ kind: "USER", tenantId: "tenant-b", targetId: "user-b" }] }), /outside the active tenant/);
  await assert.rejects(f.service.create({ ...base, visibility: "PUBLIC" }), /tenant-wide/);
  assert.equal(f.rows.size, 0);
  assert.equal(f.events.length, 0);
});

test("requires explicit bounded content and unique audience scopes", async () => {
  const f = fixture();
  await assert.rejects(f.service.create({ ...base, title: " " }), /title or body/);
  await assert.rejects(f.service.create({ ...base, audience: [base.audience[0], base.audience[0]] }), /duplicate/);
  await assert.rejects(f.service.create({ ...base, body: "x".repeat(20001) }), /title or body/);
});

test("creates scheduled announcements only with a valid ISO timestamp", async () => {
  const f = fixture();
  const scheduled = await f.service.create({ ...base, publishAt: "2026-12-21T08:00:00.000Z" });
  assert.equal(scheduled.status, "SCHEDULED");
  await assert.rejects(f.service.create({ ...base, publishAt: "tomorrow" }), /canonical UTC timestamp/);
});

test("publishes a draft with optimistic version and transactional event", async () => {
  const f = fixture();
  const created = await f.service.create(base);
  const published = await f.service.transition(created.id, "publish", 1);
  assert.equal(published.status, "PUBLISHED");
  assert.equal(published.version, 2);
  assert.ok(published.publishedAt);
  assert.equal(f.events.at(-1).event.eventType, "communications.announcement.published");
});

test("withdraws only published announcements and rejects stale versions", async () => {
  const f = fixture();
  const created = await f.service.create(base);
  await assert.rejects(f.service.transition(created.id, "withdraw", 1), /Only published/);
  await f.service.transition(created.id, "publish", 1);
  await assert.rejects(f.service.transition(created.id, "withdraw", 1), /changed by another operator/);
  const withdrawn = await f.service.transition(created.id, "withdraw", 2);
  assert.equal(withdrawn.status, "WITHDRAWN");
  assert.equal(withdrawn.version, 3);
});

test("does not reveal or mutate announcements outside the active tenant", async () => {
  const f = fixture();
  await assert.rejects(f.service.transition("123e4567-e89b-12d3-a456-426614174000", "publish", 1), /not found/);
  await assert.rejects(f.service.transition("not-an-id", "publish", 1), /identifier or expected version/);
});

test("lists announcements with validated lifecycle filters and bounded pagination", async () => {
  const f = fixture();
  await f.service.create(base);
  const page = await f.service.list("DRAFT", "10", "0");
  assert.equal(page.items.length, 1);
  assert.equal(page.items[0].status, "DRAFT");
  assert.deepEqual(page.page, { limit: 10, offset: 0, total: 1, hasMore: false });
  await assert.rejects(f.service.list("UNKNOWN"), /status filter is invalid/);
  await assert.rejects(f.service.list(undefined, "0"), /page size/);
  await assert.rejects(f.service.list(undefined, "10", "10001"), /page offset/);
});

test("accepts department and campus audience scopes within the trusted tenant", async () => {
  const f = fixture();
  const department = await f.service.create({ ...base, audience: [{ kind: "DEPARTMENT", tenantId: "tenant-a", targetId: "SCI" }] });
  const campus = await f.service.create({ ...base, audience: [{ kind: "CAMPUS", tenantId: "tenant-a", targetId: "NORTH" }] });
  assert.equal(department.audience[0].kind, "DEPARTMENT");
  assert.equal(campus.audience[0].kind, "CAMPUS");
});

test("rejects extra, symbol, accessor-backed and sparse announcement input without invoking getters", async () => {
  const f = fixture();
  await assert.rejects(f.service.create({ ...base, extra: "unexpected" }), /unsupported properties/);
  const symbolInput = { ...base };
  symbolInput[Symbol("tenant")] = "tenant-b";
  await assert.rejects(f.service.create(symbolInput), /unsupported properties/);

  let invoked = false;
  const accessorInput = { ...base };
  Object.defineProperty(accessorInput, "title", { enumerable: true, get() { invoked = true; return "unexpected"; } });
  await assert.rejects(f.service.create(accessorInput), /enumerable data properties/);
  assert.equal(invoked, false);

  const sparseAudience = [];
  sparseAudience.length = 1;
  await assert.rejects(f.service.create({ ...base, audience: sparseAudience }), /dense/);
});
