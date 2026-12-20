const test = require("node:test");
const assert = require("node:assert/strict");
const { NotificationsService } = require("../dist/notifications/notifications.service");

function fixture({ rows = [], membership = { tenantId: "tenant-a", subjectId: "recipient-a", status: "active" } } = {}) {
  const context = { require: () => ({ tenantId: "tenant-a", subjectId: "sender-a" }) };
  const inserted = [];
  const updates = [];
  let findFilter;
  let requestedLimit;
  const notificationCollection = {
    find(filter) {
      findFilter = filter;
      return { sort() { return this; }, limit(value) { requestedLimit = value; return this; }, toArray: async () => rows };
    },
    countDocuments: async () => rows.filter(row => row.readAt === null).length,
    insertOne: async (doc, session) => { inserted.push({ doc, session }); },
    updateOne: async (filter, update) => { updates.push({ filter, update }); return { modifiedCount: 1 }; },
    findOne: async () => null
  };
  const membershipCollection = { findOne: async () => membership };
  const preferenceRecords = new Map();
  const preferenceCollection = {
    findOne: async filter => preferenceRecords.get(filter.actorId) ?? null,
    insertOne: async doc => { preferenceRecords.set(doc.actorId, { ...doc }); return { acknowledged: true }; },
    updateOne: async (filter, update) => { const current = preferenceRecords.get(filter.actorId); if (current) Object.assign(current, update.$set); return { modifiedCount: current ? 1 : 0 }; }
  };
  const collections = {
    forCollection(name) {
      if (name === "tenant_notifications") return notificationCollection;
      if (name === "tenant_memberships") return membershipCollection;
      return preferenceCollection;
    }
  };
  const session = { id: "session" };
  const mongo = { withTransaction: callback => callback(session) };
  const outboxEvents = [];
  const outbox = { append: async (event, usedSession) => { outboxEvents.push({ event, usedSession }); return "event-id"; } };
  return {
    service: new NotificationsService(mongo, context, collections, outbox),
    inserted, updates, outboxEvents, session, preferenceRecords,
    get findFilter() { return findFilter; },
    get requestedLimit() { return requestedLimit; }
  };
}

test("notification preferences default to an empty muted-category list", async () => {
  const f = fixture();
  const result = await f.service.getMyPreferences();
  assert.deepEqual(result.mutedCategories, []);
  assert.deepEqual(result.availableCategories, ["academic", "finance", "service"]);
  assert.equal(result.updatedAt, null);
});

test("notification preferences are persisted in the active tenant transaction and outbox", async () => {
  const f = fixture();
  const result = await f.service.updateMyPreferences({ mutedCategories: ["service", "academic"] });
  assert.deepEqual(result.mutedCategories, ["academic", "service"]);
  assert.equal(f.outboxEvents.length, 1);
  assert.equal(f.outboxEvents[0].event.eventType, "communications.notification.preferences.updated");
  assert.deepEqual(f.outboxEvents[0].event.payload, { mutedCategories: ["academic", "service"] });
  assert.equal(f.outboxEvents[0].usedSession, f.session);
});

test("notification preferences reject duplicate and unsupported categories", async () => {
  const f = fixture();
  await assert.rejects(f.service.updateMyPreferences({ mutedCategories: ["academic", "academic"] }), /unique list/);
  await assert.rejects(f.service.updateMyPreferences({ mutedCategories: ["unknown"] }), /unique list/);
  await assert.rejects(f.service.updateMyPreferences({ mutedCategories: ["system"] }), /unique list/);
  assert.equal(f.outboxEvents.length, 0);
});

test("inbox list is restricted to the authenticated recipient", async () => {
  const f = fixture({ rows: [{ _id: "n1", title: "Notice", body: "Body", category: "academic", createdAt: new Date("2026-12-19T10:00:00Z"), readAt: null }] });
  const result = await f.service.listMine("10");
  assert.deepEqual(f.findFilter, { recipientSubjectId: "sender-a" });
  assert.equal(result.items.length, 1);
  assert.equal(result.items[0].notificationId, "n1");
  assert.equal(result.unreadCount, 1);
});

test("muted categories are excluded from the authenticated inbox and unread total", async () => {
  const f = fixture();
  f.preferenceRecords.set("sender-a", { actorId: "sender-a", mutedCategories: ["academic"] });
  await f.service.listMine("10");
  assert.deepEqual(f.findFilter, { recipientSubjectId: "sender-a", category: { $nin: ["academic"] } });
});

test("notification creation checks recipient membership and atomically writes inbox plus outbox", async () => {
  const f = fixture();
  const result = await f.service.create({
    recipientSubjectId: "recipient-a", title: "  Exam notice ", body: " Details ", category: "academic"
  });
  assert.equal(result.deliveryState, "in-app-persisted");
  assert.equal(f.inserted.length, 1);
  assert.equal(f.inserted[0].doc.tenantId, "tenant-a");
  assert.equal(f.inserted[0].doc.senderSubjectId, "sender-a");
  assert.equal(f.inserted[0].doc.title, "Exam notice");
  assert.equal(f.inserted[0].doc.readAt, null);
  assert.equal(f.inserted[0].session, f.session);
  assert.equal(f.outboxEvents.length, 1);
  assert.equal(f.outboxEvents[0].usedSession, f.session);
  assert.equal(f.outboxEvents[0].event.eventType, "communications.notification.created");
});

test("notification creation rejects malformed content and self-send", async () => {
  const f = fixture();
  await assert.rejects(f.service.create({ recipientSubjectId: "sender-a", title: "x", body: "y", category: "system" }), /cannot be sent/);
  await assert.rejects(f.service.create({ recipientSubjectId: "recipient-a", title: "", body: "y", category: "system" }), /invalid/);
});

test("read-state update is scoped to the current recipient", async () => {
  const f = fixture();
  const result = await f.service.markRead("123e4567-e89b-12d3-a456-426614174000");
  assert.equal(f.updates.length, 1);
  assert.deepEqual(f.updates[0].filter, {
    _id: "123e4567-e89b-12d3-a456-426614174000", recipientSubjectId: "sender-a", readAt: null
  });
  assert.ok(f.updates[0].update.$set.readAt instanceof Date);
  assert.equal(result.alreadyRead, false);
});

test("inbox uses stable cursor pagination and emits a continuation only when another row exists", async () => {
  const createdAt = new Date("2026-12-19T10:00:00.000Z");
  const f = fixture({ rows: [
    { _id: "123e4567-e89b-12d3-a456-426614174001", title: "First", body: "A", category: "academic", createdAt, readAt: null },
    { _id: "123e4567-e89b-12d3-a456-426614174000", title: "Second", body: "B", category: "academic", createdAt, readAt: null }
  ] });
  const result = await f.service.listMine("1");
  assert.equal(f.requestedLimit, 2);
  assert.equal(result.items.length, 1);
  assert.equal(typeof result.nextCursor, "string");
  const decoded = JSON.parse(Buffer.from(result.nextCursor, "base64url").toString("utf8"));
  assert.deepEqual(decoded, {
    createdAt: createdAt.toISOString(),
    notificationId: "123e4567-e89b-12d3-a456-426614174001"
  });
});

test("inbox rejects malformed page sizes and non-canonical cursors", async () => {
  const f = fixture();
  await assert.rejects(f.service.listMine("0"), /page size/);
  await assert.rejects(f.service.listMine("51"), /page size/);
  await assert.rejects(f.service.listMine("25", "not-a-cursor"), /cursor/);
  const malformed = Buffer.from(JSON.stringify({ createdAt: "not-a-date", notificationId: "123e4567-e89b-12d3-a456-426614174000" })).toString("base64url");
  await assert.rejects(f.service.listMine("25", malformed), /cursor/);
});

test("notification creation refuses recipients without an active tenant membership and writes nothing", async () => {
  const f = fixture({ membership: null });
  await assert.rejects(f.service.create({
    recipientSubjectId: "recipient-a", title: "Exam notice", body: "Details", category: "academic"
  }), /active recipient membership/);
  assert.equal(f.inserted.length, 0);
  assert.equal(f.outboxEvents.length, 0);
});

test("notification creation rejects invalid recipient identifiers and unsupported categories", async () => {
  const f = fixture();
  await assert.rejects(f.service.create({
    recipientSubjectId: "../other-tenant", title: "Notice", body: "Details", category: "academic"
  }), /invalid/);
  await assert.rejects(f.service.create({
    recipientSubjectId: "recipient-a", title: "Notice", body: "Details", category: "external"
  }), /invalid/);
  assert.equal(f.inserted.length, 0);
  assert.equal(f.outboxEvents.length, 0);
});
