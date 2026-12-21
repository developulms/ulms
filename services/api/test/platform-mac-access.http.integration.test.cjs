const test = require("node:test");
const assert = require("node:assert/strict");
const { Test } = require("@nestjs/testing");
const { FastifyAdapter } = require("@nestjs/platform-fastify");
const { AppModule } = require("../dist/app.module");
const { MongoService } = require("../dist/database/mongo.service");
const { TRUSTED_CREDENTIAL_RESOLVER } = require("../dist/authentication/credential-resolver");
const { platformAdminGrantInventoryMigration } = require("../dist/database/migrations/0032-platform-admin-grants-and-audit");
const { platformHostingGrantPermissionMigration } = require("../dist/database/migrations/0050-platform-hosting-grant-permission");

test("hosting access HTTP route enforces grant and signed MFA and commits platform audit evidence", {
  skip: !process.env.MONGODB_REPLICA_SET_TEST_URI && "MongoDB replica-set test URI is not configured.",
  timeout: 90_000
}, async () => {
  const previous = {
    uri: process.env.MONGODB_URI,
    database: process.env.MONGODB_DATABASE,
    acr: process.env.OIDC_PLATFORM_ADMIN_ACR,
    maxAge: process.env.PLATFORM_ADMIN_STEP_UP_MAX_AGE_SECONDS
  };
  const databaseName = "ulms_platform_hosting_access_" + process.pid + "_" + Date.now();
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
          if (!["platform-hosting-admin", "platform-hosting-unprivileged", "platform-hosting-stale"].includes(credential)) return null;
          const isAdmin = credential === "platform-hosting-admin";
          const isStale = credential === "platform-hosting-stale";
          return {
            subjectId: isAdmin ? "platform-host-admin" : isStale ? "platform-host-stale" : "platform-host-user",
            tenantIds: ["tenant-a"],
            roles: [],
            permissions: [],
            mfaVerified: !isStale,
            authenticationContext: {
              acr: "urn:ulms:platform-admin:mfa",
              amr: ["pwd", "otp"],
              authTime: isStale ? 1 : Math.floor(Date.now() / 1000)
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
    await platformHostingGrantPermissionMigration.up(mongo.db);
    const now = new Date();
    await mongo.db.collection("platform_admin_grants").insertOne({
      actorId: "platform-host-admin",
      permission: "platform.hosting.manage",
      status: "ACTIVE",
      validFrom: new Date(now.getTime() - 60_000),
      validUntil: new Date(now.getTime() + 60_000),
      grantedBy: "platform-root",
      grantReference: "123e4567-e89b-42d3-a456-426614174050"
    });

    const inject = credential => app.getHttpAdapter().getInstance().inject({
      method: "GET",
      url: "/platform/mac/access/hosting",
      headers: { authorization: "Bearer " + credential }
    });

    const allowed = await inject("platform-hosting-admin");
    assert.equal(allowed.statusCode, 200);
    assert.deepEqual(allowed.json(), { authorized: true });

    const missingGrant = await inject("platform-hosting-unprivileged");
    assert.equal(missingGrant.statusCode, 403);

    const staleStepUp = await inject("platform-hosting-stale");
    assert.equal(staleStepUp.statusCode, 403);

    const audit = await mongo.db.collection("platform_audit_events").find({
      operation: "platform.hosting.access",
      targetId: "cloud-hosting"
    }).toArray();
    assert.equal(audit.length, 3);
    assert.equal(audit.filter(event => event.outcome === "SUCCESS").length, 1);
    assert.equal(audit.filter(event => event.outcome === "DENIED").length, 2);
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
