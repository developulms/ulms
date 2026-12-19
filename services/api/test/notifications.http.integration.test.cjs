const test = require("node:test");
const assert = require("node:assert/strict");
const { Test } = require("@nestjs/testing");
const { FastifyAdapter } = require("@nestjs/platform-fastify");
const { AppModule } = require("../dist/app.module");
const { MongoService } = require("../dist/database/mongo.service");
const { TRUSTED_CREDENTIAL_RESOLVER } = require("../dist/authentication/credential-resolver");
const { outboxEventsMigration } = require("../dist/database/migrations/0002-transactional-outbox");
const { tenantMembershipsMigration } = require("../dist/database/migrations/0006-tenant-memberships");
const { tenantActivityEventsMigration } = require("../dist/database/migrations/0039-tenant-activity-events");
const { tenantNotificationsMigration } = require("../dist/database/migrations/0051-tenant-notifications");

test("notification HTTP lifecycle enforces recipient and tenant ownership", {
  skip: !process.env.MONGODB_REPLICA_SET_TEST_URI && "MongoDB replica-set test URI is not configured.",
  timeout: 90_000
}, async () => {
  const previous = { uri: process.env.MONGODB_URI, database: process.env.MONGODB_DATABASE };
  process.env.MONGODB_URI = process.env.MONGODB_REPLICA_SET_TEST_URI;
  process.env.MONGODB_DATABASE = "ulms_notifications_http_" + process.pid + "_" + Date.now();
  let app;
  try {
    const testingModule = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(TRUSTED_CREDENTIAL_RESOLVER)
      .useValue({
        isConfigured: () => true,
        resolve: async credential => {
          const subjects = {
            "notification-sender": "sender-a",
            "notification-recipient": "recipient-a",
            "notification-other": "other-a",
            "notification-no-read": "no-read-a"
          };
          const subjectId = subjects[credential];
          if (!subjectId) return null;
          return {
            subjectId,
            tenantIds: ["tenant-a"],
            roles: [],
            permissions: credential === "notification-no-read" ? [] : ["communications.notification.read", ...(credential === "notification-sender" ? ["communications.notification.send"] : [])]
          };
        }
      })
      .compile();

    app = testingModule.createNestApplication(new FastifyAdapter());
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
    const mongo = app.get(MongoService, { strict: false });
    await outboxEventsMigration.up(mongo.db);
    await tenantMembershipsMigration.up(mongo.db);
    await tenantActivityEventsMigration.up(mongo.db);
    await tenantNotificationsMigration.up(mongo.db);
    await mongo.db.collection("tenant_memberships").insertMany(["sender-a", "recipient-a", "other-a", "no-read-a"].map(subjectId => ({
      _id: "membership-" + subjectId, tenantId: "tenant-a", subjectId,
      status: "active", roles: ["student"], permissions: subjectId === "no-read-a" ? [] : ["communications.notification.read", ...(subjectId === "sender-a" ? ["communications.notification.send"] : [])],
      createdAt: new Date(), updatedAt: new Date()
    })));

    const inject = (method, url, credential, payload) => app.getHttpAdapter().getInstance().inject({
      method, url,
      headers: { authorization: "Bearer " + credential, "x-tenant-id": "tenant-a" },
      ...(payload ? { payload } : {})
    });

    const created = await inject("POST", "/notifications", "notification-sender", {
      recipientSubjectId: "recipient-a", title: "Exam timetable", body: "The timetable is available.", category: "academic"
    });
    assert.equal(created.statusCode, 201);
    const notificationId = created.json().notificationId;
    assert.equal(created.json().deliveryState, "in-app-persisted");

    const recipientInbox = await inject("GET", "/notifications/me", "notification-recipient");
    assert.equal(recipientInbox.statusCode, 200);
    assert.equal(recipientInbox.json().items.length, 1);
    assert.equal(recipientInbox.json().unreadCount, 1);
    assert.equal(recipientInbox.json().items[0].notificationId, notificationId);

    const otherInbox = await inject("GET", "/notifications/me", "notification-other");
    assert.equal(otherInbox.statusCode, 200);
    assert.equal(otherInbox.json().items.length, 0);

    const deniedInbox = await inject("GET", "/notifications/me", "notification-no-read");
    assert.equal(deniedInbox.statusCode, 403);

    const deniedMarkRead = await inject("PATCH", "/notifications/me/" + notificationId + "/read", "notification-no-read");
    assert.equal(deniedMarkRead.statusCode, 403);

    const forbiddenRead = await inject("PATCH", "/notifications/me/" + notificationId + "/read", "notification-other");
    assert.equal(forbiddenRead.statusCode, 404);

    const marked = await inject("PATCH", "/notifications/me/" + notificationId + "/read", "notification-recipient");
    assert.equal(marked.statusCode, 200);
    assert.equal(marked.json().alreadyRead, false);

    const readEvent = await mongo.db.collection("outbox_events").findOne({
      eventType: "communications.notification.read",
      aggregateId: notificationId
    });
    assert.ok(readEvent);
    assert.equal(readEvent.tenantId, "tenant-a");
    const activity = await mongo.db.collection("tenant_activity_events").findOne({
      eventType: "communications.notification.read",
      aggregateId: notificationId
    });
    assert.ok(activity);
    assert.equal(activity.subjectId, "recipient-a");

    const repeatedRead = await inject("PATCH", "/notifications/me/" + notificationId + "/read", "notification-recipient");
    assert.equal(repeatedRead.statusCode, 200);
    assert.equal(repeatedRead.json().alreadyRead, true);
    assert.equal(await mongo.db.collection("outbox_events").countDocuments({
      eventType: "communications.notification.read",
      aggregateId: notificationId
    }), 1);

    const refreshed = await inject("GET", "/notifications/me", "notification-recipient");
    assert.equal(refreshed.json().unreadCount, 0);
    assert.ok(refreshed.json().items[0].readAt);

    const outbox = await mongo.db.collection("outbox_events").findOne({
      eventType: "communications.notification.created",
      aggregateId: notificationId
    });
    assert.ok(outbox);
    assert.equal(outbox.tenantId, "tenant-a");
    assert.equal(outbox.status, "pending");
  } finally {
    if (app) {
      const mongo = app.get(MongoService, { strict: false });
      if (mongo?.isConnected) await mongo.db.dropDatabase();
      await app.close();
    }
    if (previous.uri === undefined) delete process.env.MONGODB_URI;
    else process.env.MONGODB_URI = previous.uri;
    if (previous.database === undefined) delete process.env.MONGODB_DATABASE;
    else process.env.MONGODB_DATABASE = previous.database;
  }
});
