const test = require("node:test");
const assert = require("node:assert/strict");
const { Test } = require("@nestjs/testing");
const { FastifyAdapter } = require("@nestjs/platform-fastify");
const { AppModule } = require("../dist/app.module");
const { MongoService } = require("../dist/database/mongo.service");
const { TRUSTED_CREDENTIAL_RESOLVER } = require("../dist/authentication/credential-resolver");
const { platformAdminGrantInventoryMigration } = require("../dist/database/migrations/0032-platform-admin-grants-and-audit");
const { platformConfigurationRegistryMigration } = require("../dist/database/migrations/0053-platform-configuration-registry");
const { platformConfigurationReadGrantMigration } = require("../dist/database/migrations/0054-platform-configuration-read-grant");

test("MAC configuration publishing and reads enforce distinct grants, MFA, versioning and atomic audit on a replica set", {
  skip: !process.env.MONGODB_REPLICA_SET_TEST_URI && "MongoDB replica-set test URI is not configured.",
  timeout: 90_000
}, async () => {
  const previous = {
    uri: process.env.MONGODB_URI,
    database: process.env.MONGODB_DATABASE,
    acr: process.env.OIDC_PLATFORM_ADMIN_ACR,
    maxAge: process.env.PLATFORM_ADMIN_STEP_UP_MAX_AGE_SECONDS
  };
  const databaseName = "ulms_platform_configuration_http_" + process.pid + "_" + Date.now();
  process.env.MONGODB_URI = process.env.MONGODB_REPLICA_SET_TEST_URI;
  process.env.MONGODB_DATABASE = databaseName;
  process.env.OIDC_PLATFORM_ADMIN_ACR = "urn:ulms:platform-admin:mfa";
  process.env.PLATFORM_ADMIN_STEP_UP_MAX_AGE_SECONDS = "300";

  let app;
  try {
    const subjects = {
      "platform-config-admin": "platform-config-admin-subject",
      "platform-config-reader": "platform-config-reader-subject",
      "platform-config-unprivileged": "platform-config-unprivileged-subject",
      "platform-config-stale": "platform-config-stale-subject"
    };
    const testingModule = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(TRUSTED_CREDENTIAL_RESOLVER)
      .useValue({
        isConfigured: () => true,
        resolve: async credential => {
          const subjectId = subjects[credential];
          if (!subjectId) return null;
          const stale = credential === "platform-config-stale";
          return {
            subjectId, tenantIds: ["tenant-a"], roles: [], permissions: [],
            mfaVerified: !stale,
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
    await platformAdminGrantInventoryMigration.up(mongo.db);
    await platformConfigurationRegistryMigration.up(mongo.db);
    await platformConfigurationReadGrantMigration.up(mongo.db);

    const now = new Date();
    const grant = (actorId, permission, suffix) => ({
      actorId, permission, status: "ACTIVE",
      validFrom: new Date(now.getTime() - 60_000),
      validUntil: new Date(now.getTime() + 60 * 60_000),
      grantedBy: "platform-root",
      grantReference: "123e4567-e89b-42d3-a456-4266141741" + suffix
    });
    await mongo.db.collection("platform_admin_grants").insertMany([
      grant(subjects["platform-config-admin"], "platform.configuration.manage", "00"),
      grant(subjects["platform-config-admin"], "platform.configuration.read", "01"),
      grant(subjects["platform-config-reader"], "platform.configuration.read", "02"),
      grant(subjects["platform-config-stale"], "platform.configuration.manage", "03")
    ]);

    const inject = (method, url, credential, payload) => app.getHttpAdapter().getInstance().inject({
      method, url,
      headers: { authorization: "Bearer " + credential, "content-type": "application/json" },
      ...(payload ? { payload } : {})
    });
    const publish = (credential, value, reason = "Approved platform configuration") => inject(
      "POST", "/platform/mac/configurations", credential,
      { scope: "platform", tenantId: null, key: "platform.branding", value, reason }
    );
    const read = (credential, scope = "platform", tenantId = null, key = "platform.branding") => inject(
      "POST", "/platform/mac/configurations/read-current", credential, { scope, tenantId, key }
    );

    const missingGrant = await publish("platform-config-unprivileged", { displayName: "Denied" });
    assert.equal(missingGrant.statusCode, 403);
    const staleStepUp = await publish("platform-config-stale", { displayName: "Stale" });
    assert.equal(staleStepUp.statusCode, 403);

    const first = await publish("platform-config-admin", { displayName: "ULMS" });
    assert.equal(first.statusCode, 201);
    assert.equal(first.json().version, 1);

    const readOnly = await read("platform-config-reader");
    assert.equal(readOnly.statusCode, 201);
    assert.equal(readOnly.json().version, 1);
    assert.deepEqual(readOnly.json().value, { displayName: "ULMS" });

    const noReadGrant = await read("platform-config-unprivileged");
    assert.equal(noReadGrant.statusCode, 403);

    const second = await publish("platform-config-admin", { displayName: "ULMS University Platform" });
    assert.equal(second.statusCode, 201);
    assert.equal(second.json().version, 2);

    const current = await read("platform-config-reader");
    assert.equal(current.statusCode, 201);
    assert.equal(current.json().version, 2);
    assert.deepEqual(current.json().value, { displayName: "ULMS University Platform" });

    const secretRejected = await publish("platform-config-admin", { apiKey: "must-not-persist" });
    assert.equal(secretRejected.statusCode, 400);

    const versions = await mongo.db.collection("platform_configuration_versions")
      .find({ scope: "platform", tenantId: null, key: "platform.branding" }).sort({ version: 1 }).toArray();
    assert.equal(versions.length, 2);
    assert.equal(versions[0].isCurrent, false);
    assert.equal(versions[1].isCurrent, true);

    const audit = await mongo.db.collection("platform_audit_events").find({
      resourceType: "platform-configuration"
    }).toArray();
    assert.ok(audit.some(event => event.operation === "platform.configuration.publish" && event.outcome === "SUCCESS"));
    assert.ok(audit.some(event => event.operation === "platform.configuration.publish" && event.outcome === "DENIED"));
    assert.ok(audit.some(event => event.operation === "platform.configuration.read" && event.outcome === "SUCCESS"));
    assert.ok(audit.some(event => event.operation === "platform.configuration.read" && event.outcome === "DENIED"));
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
