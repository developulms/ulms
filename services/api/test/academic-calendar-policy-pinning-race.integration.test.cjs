const test = require("node:test");
const assert = require("node:assert/strict");
const { Test } = require("@nestjs/testing");
const { FastifyAdapter } = require("@nestjs/platform-fastify");
const { AppModule } = require("../dist/app.module");
const { MongoService } = require("../dist/database/mongo.service");
const { MigrationRunner } = require("../dist/database/migrations/migration-runner");
const { ULMS_MIGRATIONS } = require("../dist/database/migrations/registry");
const { TRUSTED_CREDENTIAL_RESOLVER } = require("../dist/authentication/credential-resolver");

test("policy retirement and calendar pinning serialize on the same live replica-set guard", {
  skip: !process.env.MONGODB_REPLICA_SET_TEST_URI && "MongoDB replica-set test URI is not configured.",
  timeout: 90_000
}, async () => {
  const previousUri = process.env.MONGODB_URI;
  const previousDatabase = process.env.MONGODB_DATABASE;
  const databaseName = "ulms_policy_pin_retire_race_" + process.pid + "_" + Date.now();
  const tenantId = "university-policy-pin-race";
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
          if (credential !== "policy-pin-race-user" || tenantHint !== tenantId) return null;
          return {
            subjectId: "policy-pin-race-registrar",
            tenantIds: [tenantId],
            activeTenantId: tenantId,
            roles: ["institution-admin"],
            permissions: [
              "academic.calendar.policy.create",
              "academic.calendar.policy.read",
              "academic.calendar.policy.publish",
              "academic.calendar.policy.retire",
              "academic.calendar.create",
              "academic.calendar.read"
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
          authorization: "Bearer policy-pin-race-user",
          "x-tenant-id": tenantId
        },
        ...(payload === undefined ? {} : { payload })
      });

    const policyInput = {
      policyCode: "PINRACE",
      name: "Policy pinning race",
      timezone: "Europe/Amsterdam",
      effectiveFrom: "2026-09-01T00:00:00.000Z",
      effectiveTo: "2027-09-01T00:00:00.000Z",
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
    const createdPolicyResponse = await inject("POST", "/academic/calendar-policies", policyInput);
    assert.equal(createdPolicyResponse.statusCode, 201, createdPolicyResponse.body);
    const createdPolicy = createdPolicyResponse.json();
    const publishedResponse = await inject("POST", "/academic/calendar-policies/" + createdPolicy._id + "/publish");
    assert.equal(publishedResponse.statusCode, 201, publishedResponse.body);
    const publishedPolicy = publishedResponse.json();

    const calendarInput = {
      academicYearCode: "AY-PIN-RACE",
      name: "Policy pinning race academic year",
      timezone: "Europe/Amsterdam",
      startDate: "2026-09-01T00:00:00.000Z",
      endDate: "2027-06-30T23:59:59.999Z",
      policyId: createdPolicy._id,
      terms: [
        {
          code: "SEM1", name: "Semester One",
          startDate: "2026-09-15T00:00:00.000Z",
          endDate: "2026-12-15T23:59:59.999Z"
        },
        {
          code: "SEM2", name: "Semester Two",
          startDate: "2027-01-15T00:00:00.000Z",
          endDate: "2027-06-15T23:59:59.999Z"
        }
      ]
    };

    const [retirementResponse, calendarResponse] = await Promise.all([
      inject("POST", "/academic/calendar-policies/" + createdPolicy._id + "/retire", {
        reason: "The institution is retiring this policy after the current academic year.",
        expectedUpdatedAt: publishedPolicy.updatedAt
      }),
      inject("POST", "/academic/calendars", calendarInput)
    ]);

    assert.ok([201, 409].includes(retirementResponse.statusCode), retirementResponse.body);
    assert.ok([201, 409].includes(calendarResponse.statusCode), calendarResponse.body);
    const storedPolicy = await mongo.db.collection("academic_calendar_policies").findOne({
      _id: createdPolicy._id, tenantId
    });
    const calendars = await mongo.db.collection("academic_calendars").find({
      tenantId, academicYearCode: "AY-PIN-RACE"
    }).toArray();

    assert.ok(storedPolicy);
    assert.ok(["published", "retired"].includes(storedPolicy.status));
    if (calendarResponse.statusCode === 201) {
      assert.equal(calendars.length, 1, "a successful pin request must persist exactly one calendar");
      assert.deepEqual(calendars[0].policyRef, {
        policyId: createdPolicy._id,
        policyCode: "PINRACE",
        version: createdPolicy.version
      });
      if (storedPolicy.status === "retired") {
        assert.ok(
          calendars[0].createdAt <= storedPolicy.retiredAt,
          "a calendar pinned before retirement may retain that immutable policy version"
        );
      }
    } else {
      assert.equal(calendars.length, 0, "a rejected pin request must not leave a calendar");
      assert.equal(retirementResponse.statusCode, 201, "retirement must win when a new pin is rejected");
      assert.equal(storedPolicy.status, "retired");
    }

    if (retirementResponse.statusCode === 201) assert.equal(storedPolicy.status, "retired");
    else assert.equal(storedPolicy.status, "published");

    const retiredEvents = await mongo.db.collection("outbox_events").countDocuments({
      tenantId, aggregateId: createdPolicy._id, eventType: "academic.calendar.policy.retired"
    });
    assert.equal(retiredEvents, retirementResponse.statusCode === 201 ? 1 : 0);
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
