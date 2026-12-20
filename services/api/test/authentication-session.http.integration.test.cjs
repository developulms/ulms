const test = require("node:test");
const assert = require("node:assert/strict");
const { Test } = require("@nestjs/testing");
const { FastifyAdapter } = require("@nestjs/platform-fastify");
const { AppModule } = require("../dist/app.module");
const { MongoService } = require("../dist/database/mongo.service");
const { TRUSTED_CREDENTIAL_RESOLVER } = require("../dist/authentication/credential-resolver");
const { tokenRevocationsMigration } = require("../dist/database/migrations/0008-oidc-token-revocations");
const { platformAdminGrantInventoryMigration } = require("../dist/database/migrations/0032-platform-admin-grants-and-audit");

test("authenticated session introspection and logout expose verified memberships and durably revoke the current credential", {
  skip: !process.env.MONGODB_REPLICA_SET_TEST_URI && "MongoDB replica-set test URI is not configured.",
  timeout: 90_000
}, async () => {
  const previous = {
    uri: process.env.MONGODB_URI,
    database: process.env.MONGODB_DATABASE
  };
  const databaseName = "ulms_auth_session_http_" + process.pid + "_" + Date.now();
  process.env.MONGODB_URI = process.env.MONGODB_REPLICA_SET_TEST_URI;
  process.env.MONGODB_DATABASE = databaseName;

  let app;
  try {
    const expiresAt = Math.floor(Date.now() / 1000) + 3600;
    const testingModule = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(TRUSTED_CREDENTIAL_RESOLVER)
      .useValue({
        isConfigured: () => true,
        resolve: async credential => {
          if (credential === "session-token") {
            return {
              subjectId: "session-user-1",
              tenantIds: ["tenant-a", "tenant-b"],
              activeTenantId: "tenant-a",
              roles: ["student"],
              permissions: ["academic.course.read"],
              tokenId: "session-oidc-token-1",
              tokenExpiresAt: expiresAt
            };
          }
          if (credential === "credential-without-revocation-claims") {
            return {
              subjectId: "session-user-2",
              tenantIds: ["tenant-a"],
              roles: [],
              permissions: []
            };
          }
          return null;
        }
      })
      .compile();

    app = testingModule.createNestApplication(new FastifyAdapter());
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
    const mongo = app.get(MongoService, { strict: false });
    await tokenRevocationsMigration.up(mongo.db);
    await platformAdminGrantInventoryMigration.up(mongo.db);

    const inject = (method, url, credential) => app.getHttpAdapter().getInstance().inject({
      method, url, headers: { authorization: "Bearer " + credential }
    });

    const session = await inject("GET", "/auth/session", "session-token");
    assert.equal(session.statusCode, 200);
    assert.deepEqual(session.json(), {
      subjectId: "session-user-1",
      tenantIds: ["tenant-a", "tenant-b"],
      activeTenantId: "tenant-a"
    });

    const loggedOut = await inject("POST", "/auth/logout", "session-token");
    assert.equal(loggedOut.statusCode, 201);
    assert.deepEqual(loggedOut.json(), { loggedOut: true });

    const revocation = await mongo.db.collection("platform_token_revocations")
      .findOne({ _id: "session-oidc-token-1", subjectId: "session-user-1" });
    assert.ok(revocation);
    assert.equal(revocation.actorId, "session-user-1");
    assert.equal(revocation.expiresAt.getTime(), expiresAt * 1000);

    const auditCount = await mongo.db.collection("platform_audit_events").countDocuments({
      action: "identity.token.revoked",
      resourceId: "session-oidc-token-1"
    });
    assert.equal(auditCount, 1);

    const repeatedLogout = await inject("POST", "/auth/logout", "session-token");
    assert.equal(repeatedLogout.statusCode, 201);
    assert.deepEqual(repeatedLogout.json(), { loggedOut: true });
    assert.equal(await mongo.db.collection("platform_audit_events").countDocuments({
      action: "identity.token.revoked",
      resourceId: "session-oidc-token-1"
    }), 1);

    const missingRevocationClaims = await inject("POST", "/auth/logout", "credential-without-revocation-claims");
    assert.equal(missingRevocationClaims.statusCode, 401);

    const unauthenticated = await app.getHttpAdapter().getInstance().inject({
      method: "GET", url: "/auth/session"
    });
    assert.equal(unauthenticated.statusCode, 401);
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
