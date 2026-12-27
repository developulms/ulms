const test = require("node:test");
const assert = require("node:assert/strict");
const { AnnouncementsService } = require("../dist/announcements/announcements.service");

function fixture(existing = null) {
  const context = { require: () => ({ tenantId: "tenant-a", subjectId: "operator-a" }) };
  const rows = new Map(existing ? [[existing._id, structuredClone(existing)]] : []);
  const events = [];
  const audienceResolutions = [];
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
    { append: async (event, usedSession) => { events.push({ event, usedSession }); } },
    { resolve: async (audience, usedSession) => {
      audienceResolutions.push({ audience, usedSession });
      return ["student-1"];
    } }
  );
  return { service, rows, events, session, audienceResolutions };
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

test("accepts tenant-scoped department and campus audience selectors", async () => {
  const f = fixture();
  const result = await f.service.create({ ...base, audience: [
    { kind: "DEPARTMENT", tenantId: "tenant-a", targetId: "SCIENCE" },
    { kind: "CAMPUS", tenantId: "tenant-a", targetId: "NORTH" }
  ] });
  assert.deepEqual(result.audience.map(scope => scope.kind), ["DEPARTMENT", "CAMPUS"]);
  await assert.rejects(f.service.create({ ...base, audience: [{ kind: "DEPARTMENT", tenantId: "tenant-b", targetId: "SCIENCE" }] }), /outside the active tenant/);
});
test("creates scheduled announcements only with a valid ISO timestamp", async () => {
  const f = fixture();
  const scheduled = await f.service.create({ ...base, publishAt: "2026-12-21T08:00:00.000Z" });
  assert.equal(scheduled.status, "SCHEDULED");
  await assert.rejects(f.service.create({ ...base, publishAt: "tomorrow" }), /valid ISO timestamp/);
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


test("scheduled announcements resolve the explicit audience before persisting or publishing an outbox event", async () => {
  const f = fixture();
  const scheduled = await f.service.create({ ...base, publishAt: new Date(Date.now() + 60 * 60 * 1000).toISOString() });
  assert.equal(f.audienceResolutions.length, 1);
  assert.equal(f.audienceResolutions[0].usedSession, f.session);
  assert.deepEqual(f.audienceResolutions[0].audience, scheduled.audience);
  assert.equal(f.events[0].event.payload.resolvedRecipientCount, 1);
  assert.equal(f.events[0].event.payload.audienceScopeCount, 1);
});

test("scheduled creation fails closed before writes when no active recipients resolve", async () => {
  const f = fixture();
  f.service.audienceResolver.resolve = async () => { throw new Error("no active tenant members"); };
  await assert.rejects(f.service.create({ ...base, publishAt: new Date(Date.now() + 60 * 60 * 1000).toISOString() }), /no active tenant members/);
  assert.equal(f.rows.size, 0);
  assert.equal(f.events.length, 0);
});

test("publication re-resolves the audience in the transition transaction before state or outbox changes", async () => {
  const f = fixture();
  const created = await f.service.create(base);
  const published = await f.service.transition(created.id, "publish", 1);
  assert.equal(published.status, "PUBLISHED");
  assert.equal(f.audienceResolutions.length, 1);
  assert.equal(f.audienceResolutions[0].usedSession, f.session);
  assert.equal(f.events.at(-1).event.payload.resolvedRecipientCount, 1);
  assert.equal(f.events.at(-1).event.payload.audienceScopeCount, 1);
});

test("publication fails closed when audience resolution is unavailable and creates no publish event", async () => {
  const f = fixture();
  const created = await f.service.create(base);
  f.service.audienceResolver.resolve = async () => { throw new Error("cohort resolution unavailable"); };
  await assert.rejects(f.service.transition(created.id, "publish", 1), /cohort resolution unavailable/);
  assert.equal(f.rows.get(created.id).status, "DRAFT");
  assert.equal(f.rows.get(created.id).version, 1);
  assert.equal(f.events.length, 1);
  assert.equal(f.events[0].event.eventType, "communications.announcement.created");
});
test("prevents scheduled announcements from publishing before their scheduled time", async () => {
  const f = fixture();
  const scheduled = await f.service.create({
    ...base,
    publishAt: new Date(Date.now() + 60 * 60 * 1000).toISOString()
  });
  await assert.rejects(
    f.service.transition(scheduled.id, "publish", 1),
    /cannot be published before its scheduled publication time/
  );
  assert.equal(f.rows.get(scheduled.id).status, "SCHEDULED");
  assert.equal(f.rows.get(scheduled.id).version, 1);
  assert.equal(f.events.length, 1);
  assert.equal(f.events[0].event.eventType, "communications.announcement.created");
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
