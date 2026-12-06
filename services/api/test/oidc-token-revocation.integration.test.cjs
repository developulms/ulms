const test = require("node:test");
const assert = require("node:assert/strict");
const { Test } = require("@nestjs/testing");
const { FastifyAdapter } = require("@nestjs/platform-fastify");
const { AppModule } = require("../dist/app.module");
const { MongoService } = require("../dist/database/mongo.service");
const { MongoTokenRevocationService } = require("../dist/authentication/mongo-token-revocation.service");
const { MongoIdentityDirectory } = require("../dist/authentication/mongo-identity-directory");
const { tokenRevocationsMigration } = require("../dist/database/migrations/0008-oidc-token-revocations");

test("OIDC token revocation is durable, audited, idempotent and expires safely", {
  skip: !process.env.MONGODB_REPLICA_SET_TEST_URI && "MongoDB replica-set test URI is not configured.",
  timeout: 90_000
}, async () => {
  const previousUri = process.env.MONGODB_URI;
  const previousDatabase = process.env.MONGODB_DATABASE;
  const databaseName = "ulms_token_revocations_" + process.pid + "_" + Date.now();
  process.env.MONGODB_URI = process.env.MONGODB_REPLICA_SET_TEST_URI;
  process.env.MONGODB_DATABASE = databaseName;

  let app;
  let mongo;
  try {
    const testingModule = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = testingModule.createNestApplication(new FastifyAdapter());
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
    mongo = app.get(MongoService, { strict: false });
    const revocations = app.get(MongoTokenRevocationService, { strict: false });
    const identityDirectory = app.get(MongoIdentityDirectory, { strict: false });

    await tokenRevocationsMigration.up(mongo.db);
    await tokenRevocationsMigration.up(mongo.db);

    const input = {
      tokenId: "oidc-token-1",
      subjectId: "user-1",
      actorId: "user-1",
      reason: "User logout",
      correlationId: "correlation-logout-1",
      expiresAt: new Date(Date.now() + 60_000)
    };

    assert.equal(await revocations.revoke(input), true);
    assert.equal(await identityDirectory.isTokenRevoked(input.tokenId, input.subjectId), true);
    assert.equal(await identityDirectory.isTokenRevoked(input.tokenId, "another-user"), false);

    const stored = await mongo.db.collection("platform_token_revocations").findOne({ _id: input.tokenId });
    assert.equal(stored.reason, "User logout");
    assert.equal(stored.actorId, "user-1");

    const auditCount = await mongo.db.collection("platform_audit_events")
      .countDocuments({ action: "identity.token.revoked", resourceId: input.tokenId });
    assert.equal(auditCount, 1);

    assert.equal(await revocations.revoke(input), false);
    assert.equal(await mongo.db.collection("platform_audit_events")
      .countDocuments({ action: "identity.token.revoked", resourceId: input.tokenId }), 1);

    // Concurrent logout/revocation requests for one credential must converge
    // on one durable revocation and one audit event.
    const concurrentInput = {
      ...input,
      tokenId: "oidc-token-concurrent",
      correlationId: "correlation-concurrent-revocation-1"
    };
    const concurrentResults = await Promise.all(
      Array.from({ length: 8 }, () => revocations.revoke(concurrentInput))
    );
    assert.equal(concurrentResults.filter(Boolean).length, 1);
    assert.equal(concurrentResults.filter((value) => value === false).length, 7);
    assert.equal(await identityDirectory.isTokenRevoked(
      concurrentInput.tokenId, concurrentInput.subjectId
    ), true);
    assert.equal(await mongo.db.collection("platform_audit_events")
      .countDocuments({
        action: "identity.token.revoked",
        resourceId: concurrentInput.tokenId
      }), 1);

    await assert.rejects(
      revocations.revoke({ ...input, subjectId: "another-user" }),
      (error) => error && error.status === 409
    );

    const expired = await revocations.revoke({
      ...input,
      tokenId: "already-expired-token",
      expiresAt: new Date(Date.now() - 1000)
    });
    assert.equal(expired, false);
    assert.equal(await identityDirectory.isTokenRevoked("already-expired-token", "user-1"), false);

    const indexes = await mongo.db.collection("platform_token_revocations").listIndexes().toArray();
    assert.ok(indexes.some((index) => index.name === "ttl_platform_token_revocations_expiry" &&
      index.expireAfterSeconds === 0));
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
