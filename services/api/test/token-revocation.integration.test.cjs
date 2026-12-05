const test = require("node:test");
const assert = require("node:assert/strict");
const { Test } = require("@nestjs/testing");
const { FastifyAdapter } = require("@nestjs/platform-fastify");
const { AppModule } = require("../dist/app.module");
const { MongoService } = require("../dist/database/mongo.service");
const { MongoIdentityDirectory } = require("../dist/authentication/mongo-identity-directory");
const { MongoTokenRevocationService } = require("../dist/authentication/mongo-token-revocation.service");

test("OIDC token revocation is durable, subject-bound, idempotent and audited", {
  skip: !process.env.MONGODB_REPLICA_SET_TEST_URI && "MongoDB replica-set test URI is not configured.",
  timeout: 90_000
}, async () => {
  const previousUri = process.env.MONGODB_URI;
  const previousDatabase = process.env.MONGODB_DATABASE;
  const databaseName = "ulms_token_revocation_" + process.pid + "_" + Date.now();
  const tokenId = "revocation-integration-jti";
  const subjectId = "revocation-integration-subject";
  process.env.MONGODB_URI = process.env.MONGODB_REPLICA_SET_TEST_URI;
  process.env.MONGODB_DATABASE = databaseName;

  let app;
  let mongo;
  try {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication(new FastifyAdapter());
    await app.init();
    await app.getHttpAdapter().getInstance().ready();

    mongo = app.get(MongoService, { strict: false });
    const revocations = app.get(MongoTokenRevocationService, { strict: false });
    const identityDirectory = app.get(MongoIdentityDirectory, { strict: false });
    const expiresAt = new Date(Date.now() + 300_000);
    const input = {
      tokenId,
      subjectId,
      actorId: subjectId,
      reason: "Integration-test logout",
      correlationId: "revocation-integration-correlation",
      expiresAt
    };

    assert.equal(await identityDirectory.isTokenRevoked(tokenId, subjectId), false);
    assert.equal(await revocations.revoke(input), true);
    assert.equal(await identityDirectory.isTokenRevoked(tokenId, subjectId), true);

    // Repeated logout must be safe and must not create duplicate audit records.
    assert.equal(await revocations.revoke(input), false);
    assert.equal(await identityDirectory.isTokenRevoked(tokenId, subjectId), true);

    // A jti is bound to its original subject; another subject cannot use it.
    assert.equal(await identityDirectory.isTokenRevoked(tokenId, "different-subject"), false);
    await assert.rejects(
      revocations.revoke({ ...input, subjectId: "different-subject", actorId: "different-subject" }),
      /already associated with another subject/
    );

    const revocationRows = await mongo.db.collection("platform_token_revocations")
      .find({ _id: tokenId }).toArray();
    assert.equal(revocationRows.length, 1);
    assert.equal(revocationRows[0].subjectId, subjectId);
    assert.equal(revocationRows[0].expiresAt.getTime(), expiresAt.getTime());

    const auditRows = await mongo.db.collection("platform_audit_events")
      .find({ action: "identity.token.revoked", resourceId: tokenId }).toArray();
    assert.equal(auditRows.length, 1);
    assert.equal(auditRows[0].actorId, subjectId);
    assert.equal(auditRows[0].outcome, "succeeded");
    assert.equal(auditRows[0].correlationId, input.correlationId);

    // Expired tokens need no revocation record and cannot create audit noise.
    assert.equal(await revocations.revoke({
      ...input,
      tokenId: "already-expired-jti",
      correlationId: "expired-token-correlation",
      expiresAt: new Date(Date.now() - 1000)
    }), false);
    assert.equal(await mongo.db.collection("platform_token_revocations")
      .countDocuments({ _id: "already-expired-jti" }), 0);
    assert.equal(await mongo.db.collection("platform_audit_events")
      .countDocuments({ correlationId: "expired-token-correlation" }), 0);

    // Revocation expiry is bounded by the verifier's one-hour access-token policy.
    await assert.rejects(
      revocations.revoke({
        ...input,
        tokenId: "overlong-token-jti",
        correlationId: "overlong-token-correlation",
        expiresAt: new Date(Date.now() + 4_000_000)
      }),
      /supported access-token lifetime/
    );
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
