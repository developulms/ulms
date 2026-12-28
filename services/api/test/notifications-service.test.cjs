const test = require("node:test");
const assert = require("node:assert/strict");
const { NotificationsService } = require("../dist/notifications/notifications.service");

function fixture({
  rows = [],
  membership = { tenantId: "tenant-a", subjectId: "recipient-a", status: "active" },
  preferences = null
} = {}) {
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
  let membershipFilter;
  const membershipCollection = { findOne: async filter => { membershipFilter = filter; return membership; } };
  const preferenceCollection = { findOne: async () => preferences };
  const collections = {
    forCollection(name) {
      if (name === "tenant_notifications") return notificationCollection;
      if (name === "tenant_memberships") return membershipCollection;
      if (name === "tenant_communication_preferences") return preferenceCollection;
      throw new Error("Unexpected tenant collection: " + name);
    }
  };
  const session = { id: "session" };
  const mongo = { withTransaction: callback => callback(session) };
  const outboxEvents = [];
  const outbox = { append: async (event, usedSession) => { outboxEvents.push({ event, usedSession }); return "event-id"; } };
  return {
    service: new NotificationsService(mongo, context, collections, outbox),
    inserted, updates, outboxEvents, session,
    get membershipFilter() { return membershipFilter; },
    get findFilter() { return findFilter; },
    get requestedLimit() { return requestedLimit; }
  };
}

test("inbox list is restricted to the authenticated recipient", async () => {
  const f = fixture({ rows: [{ _id: "n1", title: "Notice", body: "Body", category: "academic", createdAt: new Date("2026-12-19T10:00:00Z"), readAt: null }] });
  const result = await f.service.listMine("10");
  assert.deepEqual(f.findFilter, { recipientSubjectId: "sender-a" });
  assert.equal(result.items.length, 1);
  assert.equal(result.items[0].notificationId, "n1");
  assert.equal(result.unreadCount, 1);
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
  assert.equal(f.membershipFilter.subjectId, "recipient-a");
  assert.equal(f.membershipFilter.status, "active");
  assert.ok(f.membershipFilter.$and[0].$or[1].validFrom.$lte instanceof Date);
  assert.ok(f.membershipFilter.$and[1].$or[1].validUntil.$gt instanceof Date);
  assert.equal(f.outboxEvents.length, 1);
  assert.equal(f.outboxEvents[0].usedSession, f.session);
  assert.equal(f.outboxEvents[0].event.eventType, "communications.notification.created");
});

test("notification creation rejects memberships outside their effective dates before writing", async () => {
  for (const membership of [
    { tenantId: "tenant-a", subjectId: "recipient-a", status: "active", validFrom: new Date(Date.now() + 60_000) },
    { tenantId: "tenant-a", subjectId: "recipient-a", status: "active", validUntil: new Date(Date.now() - 60_000) }
  ]) {
    const f = fixture({ membership });
    await assert.rejects(f.service.create({
      recipientSubjectId: "recipient-a", title: "Exam notice", body: "Details", category: "academic"
    }), /currently effective active recipient membership/);
    assert.equal(f.inserted.length, 0);
    assert.equal(f.outboxEvents.length, 0);
  }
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

test("recipient in-app opt-out suppresses optional notifications and records the suppression event", async () => {
  const f = fixture({ preferences: {
    subjectId: "recipient-a",
    preferences: {
      academic: { inApp: false, email: true, push: false }
    }
  } });
  const result = await f.service.create({
    recipientSubjectId: "recipient-a", title: "Exam notice", body: "Details", category: "academic"
  });
  assert.equal(result.notificationId, null);
  assert.equal(result.deliveryState, "in-app-suppressed");
  assert.equal(f.inserted.length, 0);
  assert.equal(f.outboxEvents.length, 1);
  assert.equal(f.outboxEvents[0].event.eventType, "communications.notification.suppressed");
  assert.equal(f.outboxEvents[0].event.payload.channel, "inApp");
  assert.equal(f.outboxEvents[0].event.payload.reason, "recipient-preference-disabled");
  assert.equal(f.outboxEvents[0].usedSession, f.session);
});

test("mandatory system in-app notices cannot be suppressed by a stored preference", async () => {
  const f = fixture({ preferences: {
    subjectId: "recipient-a",
    preferences: { system: { inApp: false, email: false, push: false } }
  } });
  const result = await f.service.create({
    recipientSubjectId: "recipient-a", title: "Security notice", body: "Action required", category: "system"
  });
  assert.equal(result.deliveryState, "in-app-persisted");
  assert.equal(f.inserted.length, 1);
  assert.equal(f.outboxEvents[0].event.eventType, "communications.notification.created");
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
