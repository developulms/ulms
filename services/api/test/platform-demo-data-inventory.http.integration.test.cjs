const test = require("node:test");
const assert = require("node:assert/strict");
const { Test } = require("@nestjs/testing");
const { FastifyAdapter } = require("@nestjs/platform-fastify");
const { AppModule } = require("../dist/app.module");
const { MongoService } = require("../dist/database/mongo.service");
const { TRUSTED_CREDENTIAL_RESOLVER } = require("../dist/authentication/credential-resolver");
const { platformAdminGrantInventoryMigration } = require("../dist/database/migrations/0032-platform-admin-grants-and-audit");
const { platformDemoDatasetsMigration } = require("../dist/database/migrations/0034-platform-demo-datasets");

test("MAC demo-data inventory returns metadata only and requires a fresh platform grant", {
  skip: !process.env.MONGODB_REPLICA_SET_TEST_URI && "MongoDB replica-set test URI is not configured.",
  timeout: 90_000
}, async () => {
  const previous = {
    uri: process.env.MONGODB_URI,
    database: process.env.MONGODB_DATABASE,
    acr: process.env.OIDC_PLATFORM_ADMIN_ACR,
    maxAge: process.env.PLATFORM_ADMIN_STEP_UP_MAX_AGE_SECONDS
  };
  const databaseName = "ulms_mac_demo_inventory_" + process.pid + "_" + Date.now();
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
          if (!["mac-demo-admin", "mac-demo-unprivileged"].includes(credential)) return null;
          return {
            subjectId: credential === "mac-demo-admin" ? "mac-platform-admin" : "mac-platform-user",
            tenantIds: ["tenant-a"],
            roles: [],
            permissions: [],
            mfaVerified: true,
            authenticationContext: {
              acr: "urn:ulms:platform-admin:mfa",
              amr: ["pwd", "otp"],
              authTime: Math.floor(Date.now() / 1000)
            }
          };
        }
      })
      .compile();

    app = testingModule.createNestApplication(new FastifyAdapter());
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
    const mongo = app.get(MongoService, { strict: false });
    await platformAdminGrantInventoryMigration.up(mongo.db);
    await platformDemoDatasetsMigration.up(mongo.db);
    const now = new Date();
    await mongo.db.collection("platform_admin_grants").insertOne({
      actorId: "mac-platform-admin",
      permission: "platform.demo_data.manage",
      status: "ACTIVE",
      validFrom: new Date(now.getTime() - 60_000),
      validUntil: new Date(now.getTime() + 60_000),
      grantedBy: "platform-root",
      grantReference: "123e4567-e89b-42d3-a456-426614174010"
    });
    await mongo.db.collection("platform_demo_datasets").insertOne({
      datasetId: "123e4567-e89b-42d3-a456-426614174020",
      name: "Synthetic test university",
      description: "Synthetic records only",
      environment: "TEST",
      enabled: false,
      hidden: true,
      records: [
        { fixtureId: "demo-student-01", entityType: "student", displayName: "Sample Student", demoOnly: true, attributes: { level: 1 } }
      ]
    });

    await assert.rejects(() => mongo.db.collection("platform_demo_datasets").insertOne({
      datasetId: "123e4567-e89b-42d3-a456-426614174021",
      name: "Invalid production fixture",
      description: "Must be rejected",
      environment: "PRODUCTION",
      enabled: false,
      hidden: true,
      records: [{ fixtureId: "demo-student-02", entityType: "student", displayName: "Invalid", demoOnly: true, attributes: {} }]
    }));

    const inject = credential => app.getHttpAdapter().getInstance().inject({
      method: "GET",
      url: "/platform/mac/demo-data",
      headers: { authorization: "Bearer " + credential }
    });
    const allowed = await inject("mac-demo-admin");
    assert.equal(allowed.statusCode, 200);
    assert.deepEqual(allowed.json(), [{
      datasetId: "123e4567-e89b-42d3-a456-426614174020",
      name: "Synthetic test university",
      environment: "TEST",
      enabled: false,
      hidden: true,
      recordCount: 1
    }]);
    assert.equal(JSON.stringify(allowed.json()).includes("Sample Student"), false);
    assert.equal(allowed.headers["cache-control"], "no-store, private");

    const denied = await inject("mac-demo-unprivileged");
    assert.equal(denied.statusCode, 403);
    const audit = await mongo.db.collection("platform_audit_events").find({
      operation: "platform.demo_data.inventory.read"
    }).toArray();
    assert.equal(audit.length, 2);
    assert.equal(audit.filter(event => event.outcome === "SUCCESS").length, 1);
    assert.equal(audit.filter(event => event.outcome === "DENIED").length, 1);
    assert.ok(audit.every(event => /^[a-f0-9]{64}$/.test(event.integrityHash)));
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
    if (previous.acr === undefined) delete process.env.OIDC_PLATFORM_ADMIN_ACR;
    else process.env.OIDC_PLATFORM_ADMIN_ACR = previous.acr;
    if (previous.maxAge === undefined) delete process.env.PLATFORM_ADMIN_STEP_UP_MAX_AGE_SECONDS;
    else process.env.PLATFORM_ADMIN_STEP_UP_MAX_AGE_SECONDS = previous.maxAge;
  }
});
