const test = require("node:test");
const assert = require("node:assert/strict");
const { Test } = require("@nestjs/testing");
const { FastifyAdapter } = require("@nestjs/platform-fastify");
const { AppModule } = require("../dist/app.module");
const { MongoService } = require("../dist/database/mongo.service");
const { TRUSTED_CREDENTIAL_RESOLVER } = require("../dist/authentication/credential-resolver");
const { MongoIdentityDirectory } = require("../dist/authentication/mongo-identity-directory");

test("authenticated logout works without tenant selection and revokes subsequent API authentication", {
  skip: !process.env.MONGODB_REPLICA_SET_TEST_URI && "MongoDB replica-set test URI is not configured.",
  timeout: 90_000
}, async () => {
  const previousUri = process.env.MONGODB_URI;
  const previousDatabase = process.env.MONGODB_DATABASE;
  const databaseName = "ulms_logout_integration_" + process.pid + "_" + Date.now();
  const tokenId = "logout-token-jti";
  const subjectId = "logout-user";
  process.env.MONGODB_URI = process.env.MONGODB_REPLICA_SET_TEST_URI;
  process.env.MONGODB_DATABASE = databaseName;

  let app;
  let mongo;
  try {
    let identityDirectory;
    const resolver = {
      isConfigured: () => true,
      resolve: async (credential, tenantHint) => {
        if (credential !== "logout-integration-token" || !identityDirectory) return null;
        if (await identityDirectory.isTokenRevoked(tokenId, subjectId)) return null;
        return {
          subjectId,
          tenantIds: ["university-a"],
          ...(tenantHint === "university-a" ? { activeTenantId: tenantHint } : {}),
          roles: ["institution-admin"],
          permissions: ["academic.calendar.read"],
          mfaVerified: true,
          tokenId,
          tokenExpiresAt: Math.floor(Date.now() / 1000) + 300
        };
      }
    };

    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(TRUSTED_CREDENTIAL_RESOLVER)
      .useValue(resolver)
      .compile();
    app = moduleRef.createNestApplication(new FastifyAdapter());
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
    mongo = app.get(MongoService, { strict: false });
    identityDirectory = app.get(MongoIdentityDirectory, { strict: false });

    const unauthenticatedLogout = await app.getHttpAdapter().getInstance().inject({
      method: "POST",
      url: "/auth/logout"
    });
    assert.equal(unauthenticatedLogout.statusCode, 401);

    const unauthenticatedSession = await app.getHttpAdapter().getInstance().inject({
      method: "GET",
      url: "/auth/session"
    });
    assert.equal(unauthenticatedSession.statusCode, 401);

    const memberships = await app.getHttpAdapter().getInstance().inject({
      method: "GET",
      url: "/auth/session",
      headers: { authorization: "Bearer logout-integration-token" }
    });
    assert.equal(memberships.statusCode, 200);
    assert.deepEqual(memberships.json(), {
      subjectId,
      tenantIds: ["university-a"]
    });

    const selectedMembership = await app.getHttpAdapter().getInstance().inject({
      method: "GET",
      url: "/auth/session",
      headers: {
        authorization: "Bearer logout-integration-token",
        "x-tenant-id": "university-a"
      }
    });
    assert.equal(selectedMembership.statusCode, 200);
    assert.deepEqual(selectedMembership.json(), {
      subjectId,
      tenantIds: ["university-a"],
      activeTenantId: "university-a"
    });

    const logout = await app.getHttpAdapter().getInstance().inject({
      method: "POST",
      url: "/auth/logout",
      headers: { authorization: "Bearer logout-integration-token" }
    });
    assert.equal(logout.statusCode, 201);
    assert.deepEqual(logout.json(), { loggedOut: true });

    const revoked = await mongo.db.collection("platform_token_revocations").findOne({ _id: tokenId });
    assert.equal(revoked.subjectId, subjectId);
    const audit = await mongo.db.collection("platform_audit_events").findOne({
      action: "identity.token.revoked",
      resourceId: tokenId
    });
    assert.equal(audit.actorId, subjectId);

    const subsequentRequest = await app.getHttpAdapter().getInstance().inject({
      method: "GET",
      url: "/academic/calendars",
      headers: {
        authorization: "Bearer logout-integration-token",
        "x-tenant-id": "university-a"
      }
    });
    assert.equal(subsequentRequest.statusCode, 401);
  } finally {
    if (mongo) {
      try { await mongo.db.dropDatabase(); } catch { /* Preserve the original integration failure. */ }
    }
    if (app) await app.close().catch(() => undefined);
    if (previousUri === undefined) delete process.env.MONGODB_URI;
    else process.env.MONGODB_URI = previousUri;
    if (previousDatabase === undefined) delete process.env.MONGODB_DATABASE;
    else process.env.MONGODB_DATABASE = previousDatabase;
  }
});
