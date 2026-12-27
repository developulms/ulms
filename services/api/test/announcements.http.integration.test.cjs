const test = require("node:test");
const assert = require("node:assert/strict");
const { Test } = require("@nestjs/testing");
const { FastifyAdapter } = require("@nestjs/platform-fastify");
const { AppModule } = require("../dist/app.module");
const { MongoService } = require("../dist/database/mongo.service");
const { TRUSTED_CREDENTIAL_RESOLVER } = require("../dist/authentication/credential-resolver");
const { outboxEventsMigration } = require("../dist/database/migrations/0002-transactional-outbox");
const { tenantAnnouncementsMigration } = require("../dist/database/migrations/0056-tenant-announcements");
const { tenantMembershipsMigration } = require("../dist/database/migrations/0006-tenant-memberships");

test("announcement HTTP lifecycle enforces permissions, tenant ownership and transactional events", {
  skip: !process.env.MONGODB_REPLICA_SET_TEST_URI && "MongoDB replica-set test URI is not configured.",
  timeout: 90_000
}, async () => {
  const previous = { uri: process.env.MONGODB_URI, database: process.env.MONGODB_DATABASE };
  process.env.MONGODB_URI = process.env.MONGODB_REPLICA_SET_TEST_URI;
  process.env.MONGODB_DATABASE = "ulms_announcements_http_" + process.pid + "_" + Date.now();
  let app;
  try {
    const testingModule = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(TRUSTED_CREDENTIAL_RESOLVER)
      .useValue({
        isConfigured: () => true,
        resolve: async credential => {
          const identities = {
            "announcement-editor": { subjectId: "editor-a", permissions: ["communications.announcement.manage", "communications.announcement.publish"] },
            "announcement-manager-only": { subjectId: "manager-a", permissions: ["communications.announcement.manage"] },
            "announcement-reader": { subjectId: "reader-a", permissions: [] },
            "announcement-other-tenant": { subjectId: "other-a", tenantIds: ["tenant-b"], permissions: ["communications.announcement.manage", "communications.announcement.publish"] }
          };
          const identity = identities[credential];
          if (!identity) return null;
          return {
            subjectId: identity.subjectId,
            tenantIds: identity.tenantIds ?? ["tenant-a"],
            roles: [],
            permissions: identity.permissions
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
    await tenantAnnouncementsMigration.up(mongo.db);
    await mongo.db.collection("tenant_memberships").insertOne({
      tenantId: "tenant-a", subjectId: "student-a", status: "active",
      roles: ["STUDENT"], permissions: [], createdAt: new Date(), updatedAt: new Date()
    });

    const inject = (method, url, credential, payload, tenantId = "tenant-a") =>
      app.getHttpAdapter().getInstance().inject({
        method, url,
        headers: { authorization: "Bearer " + credential, "x-tenant-id": tenantId },
        ...(payload ? { payload } : {})
      });
    const input = {
      title: "Registration opens",
      body: "Registration begins Monday.",
      audience: [{ kind: "ROLE", tenantId: "tenant-a", targetId: "STUDENT" }]
    };

    const deniedCreate = await inject("POST", "/announcements", "announcement-reader", input);
    assert.equal(deniedCreate.statusCode, 403);
    const deniedPublish = await inject("POST", "/announcements/123e4567-e89b-12d3-a456-426614174000/publish", "announcement-manager-only", { expectedVersion: 1 });
    assert.equal(deniedPublish.statusCode, 403);

    const created = await inject("POST", "/announcements", "announcement-editor", input);
    assert.equal(created.statusCode, 201);
    assert.equal(created.json().status, "DRAFT");
    assert.equal(created.json().version, 1);
    const announcementId = created.json().id;

    const deniedList = await inject("GET", "/announcements", "announcement-reader", null);
    assert.equal(deniedList.statusCode, 403);
    const listed = await inject("GET", "/announcements?status=DRAFT&limit=10&offset=0", "announcement-editor", null);
    assert.equal(listed.statusCode, 200);
    assert.equal(listed.json().items.length, 1);
    assert.equal(listed.json().items[0].id, announcementId);
    assert.deepEqual(listed.json().page, { limit: 10, offset: 0, total: 1, hasMore: false });

    const crossTenantAudience = await inject("POST", "/announcements", "announcement-editor", {
      ...input, audience: [{ kind: "USER", tenantId: "tenant-b", targetId: "user-b" }]
    });
    assert.equal(crossTenantAudience.statusCode, 400);

    const published = await inject("POST", "/announcements/" + announcementId + "/publish", "announcement-editor", { expectedVersion: 1 });
    assert.equal(published.statusCode, 201);
    assert.equal(published.json().status, "PUBLISHED");
    assert.equal(published.json().version, 2);

    const staleWithdraw = await inject("POST", "/announcements/" + announcementId + "/withdraw", "announcement-editor", { expectedVersion: 1 });
    assert.equal(staleWithdraw.statusCode, 409);

    const withdrawn = await inject("POST", "/announcements/" + announcementId + "/withdraw", "announcement-editor", { expectedVersion: 2 });
    assert.equal(withdrawn.statusCode, 201);
    assert.equal(withdrawn.json().status, "WITHDRAWN");
    assert.equal(withdrawn.json().version, 3);

    const events = await mongo.db.collection("outbox_events").find({
      aggregateId: announcementId,
      eventType: { $in: [
        "communications.announcement.created",
        "communications.announcement.published",
        "communications.announcement.withdrawn"
      ] }
    }).sort({ createdAt: 1 }).toArray();
    assert.deepEqual(events.map(event => event.eventType).sort(), [
      "communications.announcement.created",
      "communications.announcement.published",
      "communications.announcement.withdrawn"
    ].sort());
    assert.ok(events.every(event => event.tenantId === "tenant-a" && event.status === "pending"));

    const wrongTenant = await inject("POST", "/announcements/" + announcementId + "/publish", "announcement-other-tenant", { expectedVersion: 3 }, "tenant-b");
    assert.equal(wrongTenant.statusCode, 404);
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
