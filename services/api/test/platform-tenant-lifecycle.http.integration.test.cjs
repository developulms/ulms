const test = require("node:test");
const assert = require("node:assert/strict");
const { Test } = require("@nestjs/testing");
const { FastifyAdapter } = require("@nestjs/platform-fastify");
const { AppModule } = require("../dist/app.module");
const { MongoService } = require("../dist/database/mongo.service");
const { TRUSTED_CREDENTIAL_RESOLVER } = require("../dist/authentication/credential-resolver");
const { tenantRegistryMigration } = require("../dist/database/migrations/0001-tenant-registry");
const { platformAdminGrantInventoryMigration } = require("../dist/database/migrations/0032-platform-admin-grants-and-audit");

test("MAC tenant provisioning and lifecycle transitions enforce MFA, grants, CAS and atomic audit on a replica set", {
  skip: !process.env.MONGODB_REPLICA_SET_TEST_URI && "MongoDB replica-set test URI is not configured.",
  timeout: 90_000
}, async () => {
  const previous = {
    uri: process.env.MONGODB_URI,
    database: process.env.MONGODB_DATABASE,
    acr: process.env.OIDC_PLATFORM_ADMIN_ACR,
    maxAge: process.env.PLATFORM_ADMIN_STEP_UP_MAX_AGE_SECONDS
  };
  const databaseName = "ulms_platform_tenant_lifecycle_http_" + process.pid + "_" + Date.now();
  process.env.MONGODB_URI = process.env.MONGODB_REPLICA_SET_TEST_URI;
  process.env.MONGODB_DATABASE = databaseName;
  process.env.OIDC_PLATFORM_ADMIN_ACR = "urn:ulms:platform-admin:mfa";
  process.env.PLATFORM_ADMIN_STEP_UP_MAX_AGE_SECONDS = "300";

  let app;
  try {
    const subjects = {
      "tenant-lifecycle-admin": "tenant-lifecycle-admin-subject",
      "tenant-lifecycle-unprivileged": "tenant-lifecycle-unprivileged-subject",
      "tenant-lifecycle-stale": "tenant-lifecycle-stale-subject"
    };
    const testingModule = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(TRUSTED_CREDENTIAL_RESOLVER)
      .useValue({
        isConfigured: () => true,
        resolve: async credential => {
          const subjectId = subjects[credential];
          if (!subjectId) return null;
          const stale = credential === "tenant-lifecycle-stale";
          return {
            subjectId, tenantIds: ["tenant-a"], roles: [], permissions: [],
            authenticationContext: {
              acr: "urn:ulms:platform-admin:mfa",
              amr: ["pwd", "otp"],
              authTime: stale ? 1 : Math.floor(Date.now() / 1000)
            }
          };
        }
      })
      .compile();

    app = testingModule.createNestApplication(new FastifyAdapter());
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
    const mongo = app.get(MongoService, { strict: false });
    await tenantRegistryMigration.up(mongo.db);
    await platformAdminGrantInventoryMigration.up(mongo.db);
    const now = new Date();
    await mongo.db.collection("platform_admin_grants").insertMany([
      {
        actorId: subjects["tenant-lifecycle-admin"], permission: "tenant.lifecycle.manage", status: "ACTIVE",
        validFrom: new Date(now.getTime() - 60_000), validUntil: new Date(now.getTime() + 60 * 60_000),
        grantedBy: "platform-root", grantReference: "123e4567-e89b-42d3-a456-426614174200"
      },
      {
        actorId: subjects["tenant-lifecycle-stale"], permission: "tenant.lifecycle.manage", status: "ACTIVE",
        validFrom: new Date(now.getTime() - 60_000), validUntil: new Date(now.getTime() + 60 * 60_000),
        grantedBy: "platform-root", grantReference: "123e4567-e89b-42d3-a456-426614174201"
      }
    ]);

    const inject = (method, url, credential, payload) => app.getHttpAdapter().getInstance().inject({
      method, url,
      headers: { authorization: "Bearer " + credential, "content-type": "application/json" },
      ...(payload ? { payload } : {})
    });
    const provisionBody = {
      slug: "north-campus", name: "North Campus University",
      reason: "Approved institutional onboarding"
    };
    const noGrant = await inject("POST", "/platform/mac/tenants", "tenant-lifecycle-unprivileged", provisionBody);
    assert.equal(noGrant.statusCode, 403);
    const stale = await inject("POST", "/platform/mac/tenants", "tenant-lifecycle-stale", provisionBody);
    assert.equal(stale.statusCode, 403);

    const provisioned = await inject("POST", "/platform/mac/tenants", "tenant-lifecycle-admin", provisionBody);
    assert.equal(provisioned.statusCode, 201);
    assert.equal(provisioned.json().tenantId, "north-campus");
    assert.equal(provisioned.json().status, "provisioning");
    const duplicate = await inject("POST", "/platform/mac/tenants", "tenant-lifecycle-admin", provisionBody);
    assert.equal(duplicate.statusCode, 409);

    const activated = await inject("POST", "/platform/mac/tenants/north-campus/lifecycle", "tenant-lifecycle-admin", {
      status: "active", expectedUpdatedAt: provisioned.json().createdAt,
      reason: "Institutional onboarding completed"
    });
    assert.equal(activated.statusCode, 201);
    assert.equal(activated.json().status, "active");

    const stored = await mongo.db.collection("tenant_registry").findOne({ slug: "north-campus" });
    assert.equal(stored.status, "active");
    const audit = await mongo.db.collection("platform_audit_events").find({ resourceId: "north-campus" }).toArray();
    assert.ok(audit.some(event => event.operation === "tenant.provision" && event.outcome === "SUCCESS"));
    assert.ok(audit.some(event => event.operation === "tenant.provision" && event.outcome === "DENIED"));
    assert.ok(audit.some(event => event.operation === "tenant.lifecycle.transition" && event.outcome === "SUCCESS"));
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
