const test = require("node:test");
const assert = require("node:assert/strict");
const { Test } = require("@nestjs/testing");
const { FastifyAdapter } = require("@nestjs/platform-fastify");
const { AppModule } = require("../dist/app.module");
const { MongoService } = require("../dist/database/mongo.service");
const { MigrationRunner } = require("../dist/database/migrations/migration-runner");
const { ULMS_MIGRATIONS } = require("../dist/database/migrations/registry");
const { TRUSTED_CREDENTIAL_RESOLVER } = require("../dist/authentication/credential-resolver");

test("competing overlapping policy publications serialize on a live MongoDB replica set", {
  skip: !process.env.MONGODB_REPLICA_SET_TEST_URI && "MongoDB replica-set test URI is not configured.",
  timeout: 90_000
}, async () => {
  const previousUri = process.env.MONGODB_URI;
  const previousDatabase = process.env.MONGODB_DATABASE;
  const databaseName = "ulms_policy_publication_race_" + process.pid + "_" + Date.now();
  const tenantId = "university-policy-publication-race";
  process.env.MONGODB_URI = process.env.MONGODB_REPLICA_SET_TEST_URI;
  process.env.MONGODB_DATABASE = databaseName;

  let app;
  let mongo;
  try {
    const testingModule = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(TRUSTED_CREDENTIAL_RESOLVER)
      .useValue({
        isConfigured: () => true,
        resolve: async (credential, tenantHint) => {
          if (credential !== "policy-publication-race-user" || tenantHint !== tenantId) return null;
          return {
            subjectId: "policy-publication-race-registrar",
            tenantIds: [tenantId],
            activeTenantId: tenantId,
            roles: ["institution-admin"],
            permissions: [
              "academic.calendar.policy.create",
              "academic.calendar.policy.read",
              "academic.calendar.policy.publish"
            ],
            mfaVerified: true
          };
        }
      })
      .compile();

    app = testingModule.createNestApplication(new FastifyAdapter());
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
    mongo = app.get(MongoService, { strict: false });
    await app.get(MigrationRunner, { strict: false }).runPending(ULMS_MIGRATIONS);

    const inject = (method, url, payload) =>
      app.getHttpAdapter().getInstance().inject({
        method,
        url,
        headers: {
          authorization: "Bearer policy-publication-race-user",
          "x-tenant-id": tenantId
        },
        ...(payload === undefined ? {} : { payload })
      });

    const input = {
      policyCode: "OVERLAPRACE",
      name: "Overlapping publication race",
      timezone: "Europe/Amsterdam",
      effectiveFrom: "2027-01-01T00:00:00.000Z",
      effectiveTo: "2027-12-31T23:59:59.999Z",
      academicYearBoundary: { month: 9, day: 1 },
      termRules: {
        minimumTerms: 2, maximumTerms: 4,
        minimumDurationDays: 30, maximumDurationDays: 180,
        minimumGapDays: 0, maximumGapDays: 30
      },
      registrationWindowDays: 30,
      examinationWindowDays: 14,
      holidays: []
    };

    const firstResponse = await inject("POST", "/academic/calendar-policies", input);
    assert.equal(firstResponse.statusCode, 201, firstResponse.body);
    const first = firstResponse.json();
    const secondResponse = await inject("POST", "/academic/calendar-policies", input);
    assert.equal(secondResponse.statusCode, 201, secondResponse.body);
    const second = secondResponse.json();
    assert.equal(first.policyCode, second.policyCode);
    assert.notEqual(first.version, second.version);

    const results = await Promise.all([
      inject("POST", "/academic/calendar-policies/" + first._id + "/publish"),
      inject("POST", "/academic/calendar-policies/" + second._id + "/publish")
    ]);
    const statuses = results.map((response) => response.statusCode).sort();
    assert.deepEqual(statuses, [201, 409], "exactly one overlapping policy version may be published");
    const policies = await mongo.db.collection("academic_calendar_policies").find({
      tenantId, policyCode: "OVERLAPRACE"
    }).toArray();
    assert.equal(policies.filter((policy) => policy.status === "published").length, 1);
    assert.equal(policies.filter((policy) => policy.status === "draft").length, 1);
    assert.equal(await mongo.db.collection("academic_calendar_policy_audit").countDocuments({
      tenantId, policyCode: "OVERLAPRACE", action: "published"
    }), 1);
    assert.equal(await mongo.db.collection("outbox_events").countDocuments({
      tenantId,
      eventType: "academic.calendar.policy.published"
    }), 1);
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
