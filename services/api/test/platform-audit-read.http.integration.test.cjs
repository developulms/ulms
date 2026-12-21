const test = require("node:test");
const assert = require("node:assert/strict");
const { Test } = require("@nestjs/testing");
const { FastifyAdapter } = require("@nestjs/platform-fastify");
const { AppModule } = require("../dist/app.module");
const { MongoService } = require("../dist/database/mongo.service");
const { TRUSTED_CREDENTIAL_RESOLVER } = require("../dist/authentication/credential-resolver");
const { platformAdminGrantInventoryMigration } = require("../dist/database/migrations/0032-platform-admin-grants-and-audit");
const { platformAuditReadCursorIndexMigration } = require("../dist/database/migrations/0033-platform-audit-read-cursor-index");

test("MAC audit read and export enforce distinct grants and persist audit evidence", {
  skip: !process.env.MONGODB_REPLICA_SET_TEST_URI && "MongoDB replica-set test URI is not configured.",
  timeout: 90_000
}, async () => {
  const previous = {
    uri: process.env.MONGODB_URI, database: process.env.MONGODB_DATABASE,
    acr: process.env.OIDC_PLATFORM_ADMIN_ACR, maxAge: process.env.PLATFORM_ADMIN_STEP_UP_MAX_AGE_SECONDS
  };
  const databaseName = "ulms_platform_audit_http_" + process.pid + "_" + Date.now();
  process.env.MONGODB_URI = process.env.MONGODB_REPLICA_SET_TEST_URI;
  process.env.MONGODB_DATABASE = databaseName;
  process.env.OIDC_PLATFORM_ADMIN_ACR = "urn:ulms:platform-admin:mfa";
  process.env.PLATFORM_ADMIN_STEP_UP_MAX_AGE_SECONDS = "300";
  let app;
  try {
    const testingModule = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(TRUSTED_CREDENTIAL_RESOLVER)
      .useValue({
        isConfigured: () => true,
        resolve: async credential => {
          if (!["audit-reader", "audit-exporter", "audit-unprivileged"].includes(credential)) return null;
          const subjectId = credential === "audit-reader" ? "audit-reader-1" :
            credential === "audit-exporter" ? "audit-exporter-1" : "audit-unprivileged-1";
          return {
            subjectId, tenantIds: ["tenant-a"], roles: [], permissions: [], mfaVerified: true,
            authenticationContext: { acr: "urn:ulms:platform-admin:mfa", amr: ["pwd", "otp"], authTime: Math.floor(Date.now() / 1000) }
          };
        }
      }).compile();
    app = testingModule.createNestApplication(new FastifyAdapter());
    app.setGlobalPrefix("api");
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
    const mongo = app.get(MongoService, { strict: false });
    await platformAdminGrantInventoryMigration.up(mongo.db);
    await platformAuditReadCursorIndexMigration.up(mongo.db);
    const now = new Date();
    for (const [actorId, permission] of [
      ["audit-reader-1", "audit.read"], ["audit-exporter-1", "audit.export"]
    ]) {
      await mongo.db.collection("platform_admin_grants").insertOne({
        actorId, permission, status: "ACTIVE",
        validFrom: new Date(now.getTime() - 60_000), validUntil: new Date(now.getTime() + 60_000),
        grantedBy: "platform-root", grantReference: actorId + "-grant"
      });
    }
    const hashEvent = event => {
      const canonical = JSON.stringify({
        _id: event._id, schemaVersion: event.schemaVersion, eventId: event.eventId,
        occurredAt: event.occurredAt.toISOString(), actorType: event.actorType, action: event.action,
        outcome: event.outcome, actorId: event.actorId, resourceType: event.resourceType,
        resourceId: event.resourceId, correlationId: event.correlationId,
        operation: event.operation, targetType: event.targetType, targetId: event.targetId
      });
      return require("node:crypto").createHash("sha256").update(canonical, "utf8").digest("hex");
    };
    const seedEvent = {
      _id: "seed-audit-event", schemaVersion: 1, eventId: "123e4567-e89b-42d3-a456-426614174000",
      occurredAt: new Date(now.getTime() - 2_000), actorType: "platform-admin", action: "platform.admin_action",
      outcome: "SUCCESS", actorId: "seed-admin", resourceType: "tenant", resourceId: "tenant-a",
      correlationId: "seed-correlation", operation: "tenant.provision", targetType: "tenant", targetId: "tenant-a"
    };
    const olderEvent = {
      ...seedEvent, _id: "seed-audit-event-older", eventId: "123e4567-e89b-42d3-a456-426614174001",
      occurredAt: new Date(now.getTime() - 3_000), correlationId: "older-seed-correlation"
    };
    await mongo.db.collection("platform_audit_events").insertMany([
      { ...seedEvent, integrityHash: hashEvent(seedEvent) },
      { ...olderEvent, integrityHash: hashEvent(olderEvent) }
    ]);
    const inject = (credential, path) => app.getHttpAdapter().getInstance().inject({
      method: "GET", url: path, headers: { authorization: "Bearer " + credential }
    });
    const from = new Date(now.getTime() - 60_000).toISOString();
    const to = new Date(now.getTime() - 1_000).toISOString();
    const read = await inject("audit-reader", "/api/platform/mac/audit/events?from=" + encodeURIComponent(from) + "&to=" + encodeURIComponent(to) + "&limit=1");
    assert.equal(read.statusCode, 200);
    assert.equal(read.json().items.length, 1);
    assert.equal(read.json().items[0].eventId, "123e4567-e89b-42d3-a456-426614174000");
    assert.equal(read.json().items[0].integrityVerified, true);
    assert.equal(typeof read.json().nextCursor, "string");
    const nextPage = await inject("audit-reader", "/api/platform/mac/audit/events?from=" + encodeURIComponent(from) + "&to=" + encodeURIComponent(to) + "&limit=1&afterEventId=" + read.json().nextCursor);
    assert.equal(nextPage.statusCode, 200);
    assert.equal(nextPage.json().items.length, 1);
    assert.equal(nextPage.json().items[0].eventId, "123e4567-e89b-42d3-a456-426614174001");
    assert.equal(nextPage.json().items[0].integrityVerified, true);
    const wrongGrant = await inject("audit-reader", "/api/platform/mac/audit/events/export");
    assert.equal(wrongGrant.statusCode, 403);
    const exportResponse = await inject("audit-exporter", "/api/platform/mac/audit/events/export");
    assert.equal(exportResponse.statusCode, 200);
    const denied = await inject("audit-unprivileged", "/api/platform/mac/audit/events");
    assert.equal(denied.statusCode, 403);
    const evidence = await mongo.db.collection("platform_audit_events").find({
      operation: { $in: ["audit.read", "audit.export"] }
    }).toArray();
    assert.equal(evidence.length, 5);
    assert.equal(evidence.filter(event => event.outcome === "SUCCESS").length, 3);
    assert.equal(evidence.filter(event => event.outcome === "DENIED").length, 2);
    assert.ok(evidence.every(event => /^[a-f0-9]{64}$/.test(event.integrityHash)));
  } finally {
    if (app) {
      const mongo = app.get(MongoService, { strict: false });
      if (mongo?.isConnected) await mongo.db.dropDatabase();
      await app.close();
    }
    for (const [key, value] of Object.entries({
      MONGODB_URI: previous.uri, MONGODB_DATABASE: previous.database,
      OIDC_PLATFORM_ADMIN_ACR: previous.acr, PLATFORM_ADMIN_STEP_UP_MAX_AGE_SECONDS: previous.maxAge
    })) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
  }
});
