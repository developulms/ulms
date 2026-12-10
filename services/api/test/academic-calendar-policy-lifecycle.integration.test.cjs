const test = require("node:test");
const assert = require("node:assert/strict");
const { Test } = require("@nestjs/testing");
const { FastifyAdapter } = require("@nestjs/platform-fastify");
const { AppModule } = require("../dist/app.module");
const { MongoService } = require("../dist/database/mongo.service");
const { MigrationRunner } = require("../dist/database/migrations/migration-runner");
const { ULMS_MIGRATIONS } = require("../dist/database/migrations/registry");
const { TRUSTED_CREDENTIAL_RESOLVER } = require("../dist/authentication/credential-resolver");

test("academic policy draft, publication, retirement, audit and outbox work on a live replica set", {
  skip: !process.env.MONGODB_REPLICA_SET_TEST_URI && "MongoDB replica-set test URI is not configured.",
  timeout: 90_000
}, async () => {
  const previousUri = process.env.MONGODB_URI;
  const previousDatabase = process.env.MONGODB_DATABASE;
  const databaseName = "ulms_policy_lifecycle_" + process.pid + "_" + Date.now();
  const tenantId = "university-policy-lifecycle";
  const foreignTenantId = "university-policy-foreign";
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
          if (credential !== "policy-lifecycle-user" ||
              ![tenantId, foreignTenantId].includes(tenantHint)) return null;
          return {
            subjectId: "policy-lifecycle-registrar",
            tenantIds: [tenantId, foreignTenantId],
            activeTenantId: tenantHint,
            roles: ["institution-admin"],
            permissions: [
              "academic.calendar.policy.create",
              "academic.calendar.policy.read",
              "academic.calendar.policy.update",
              "academic.calendar.policy.publish",
              "academic.calendar.policy.retire",
              "academic.calendar.policy.audit.read"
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

    const inject = (method, url, tenant = tenantId, payload) =>
      app.getHttpAdapter().getInstance().inject({
        method,
        url,
        headers: {
          authorization: "Bearer policy-lifecycle-user",
          "x-tenant-id": tenant
        },
        ...(payload === undefined ? {} : { payload })
      });

    const policyInput = {
      policyCode: "INTEGRATION",
      name: "Integration policy",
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

    const createdResponse = await inject("POST", "/academic/calendar-policies", tenantId, policyInput);
    assert.equal(createdResponse.statusCode, 201, createdResponse.body);
    const created = createdResponse.json();
    assert.equal(created.status, "draft");
    assert.equal(created.version, 1);

    const foreignRead = await inject("GET", "/academic/calendar-policies/" + created._id, foreignTenantId);
    assert.equal(foreignRead.statusCode, 404, "policy records must not leak across tenants");

    const editedResponse = await inject("PATCH", "/academic/calendar-policies/" + created._id, tenantId, {
      policy: { ...policyInput, name: "Updated integration policy" },
      expectedUpdatedAt: created.updatedAt
    });
    assert.equal(editedResponse.statusCode, 200, editedResponse.body);
    const edited = editedResponse.json();
    assert.equal(edited.name, "Updated integration policy");
    assert.notEqual(edited.updatedAt, created.updatedAt);

    const publishedResponse = await inject("POST", "/academic/calendar-policies/" + created._id + "/publish", tenantId);
    assert.equal(publishedResponse.statusCode, 201, publishedResponse.body);
    const published = publishedResponse.json();
    assert.equal(published.status, "published");

    const retiredResponse = await inject("POST", "/academic/calendar-policies/" + created._id + "/retire", tenantId, {
      reason: "The institution approved a replacement policy version.",
      expectedUpdatedAt: published.updatedAt
    });
    assert.equal(retiredResponse.statusCode, 201, retiredResponse.body);
    assert.equal(retiredResponse.json().status, "retired");

    const auditResponse = await inject("GET", "/academic/calendar-policies/" + created._id + "/audit?limit=100", tenantId);
    assert.equal(auditResponse.statusCode, 200, auditResponse.body);
    const audit = auditResponse.json();
    assert.deepEqual(audit.map((entry) => entry.action).sort(), [
      "draft-created", "draft-updated", "published", "retired"
    ]);
    assert.ok(audit.every((entry) => entry.tenantId === tenantId));
    assert.ok(audit.every((entry) => entry.actorId === "policy-lifecycle-registrar"));

    const stored = await mongo.db.collection("academic_calendar_policies").findOne({
      _id: created._id, tenantId
    });
    assert.equal(stored.status, "retired");
    assert.equal(await mongo.db.collection("academic_calendar_policy_audit").countDocuments({
      policyId: created._id, tenantId
    }), 4);
    assert.deepEqual(
      (await mongo.db.collection("outbox_events").find({
        aggregateId: created._id, tenantId
      }).sort({ occurredAt: 1 }).toArray()).map((event) => event.eventType),
      [
        "academic.calendar.policy.draft-created",
        "academic.calendar.policy.draft-updated",
        "academic.calendar.policy.published",
        "academic.calendar.policy.retired"
      ]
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
