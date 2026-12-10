const test = require("node:test");
const assert = require("node:assert/strict");
const { Test } = require("@nestjs/testing");
const { FastifyAdapter } = require("@nestjs/platform-fastify");
const { AppModule } = require("../dist/app.module");
const { MongoService } = require("../dist/database/mongo.service");
const { TRUSTED_CREDENTIAL_RESOLVER } = require("../dist/authentication/credential-resolver");
const { AcademicTermDependencyService } = require("../dist/academic/academic-term-dependency.service");
const { TenantContextService } = require("../dist/tenancy/tenant-context.service");

test("internal dependency registration and term cancellation serialize on a real MongoDB replica set", {
  skip: !process.env.MONGODB_REPLICA_SET_TEST_URI && "MongoDB replica-set test URI is not configured.",
  timeout: 90_000
}, async () => {
  const previousUri = process.env.MONGODB_URI;
  const previousDatabase = process.env.MONGODB_DATABASE;
  const databaseName = "ulms_term_dependency_guard_" + process.pid + "_" + Date.now();
  const tenantId = "university-term-guard";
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
          if (credential !== "term-guard-integration-user" || tenantHint !== tenantId) return null;
          return {
            subjectId: "term-guard-registrar",
            tenantIds: [tenantId],
            activeTenantId: tenantId,
            roles: ["institution-admin"],
            permissions: [
              "academic.calendar.create",
              "academic.calendar.read",
              "academic.calendar.publish",
              "academic.calendar.term.cancel"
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
    const dependencies = app.get(AcademicTermDependencyService, { strict: false });
    const tenantContext = app.get(TenantContextService, { strict: false });
    const inject = (method, url, payload) =>
      app.getHttpAdapter().getInstance().inject({
        method,
        url,
        headers: {
          authorization: "Bearer term-guard-integration-user",
          "x-tenant-id": tenantId
        },
        ...(payload === undefined ? {} : { payload })
      });

    const created = await inject("POST", "/academic/calendars", {
      academicYearCode: "AY-TERM-GUARD",
      name: "Term Dependency Guard Academic Year",
      timezone: "Africa/Kampala",
      startDate: "2026-01-01T00:00:00.000Z",
      endDate: "2026-12-31T23:59:59.999Z",
      terms: [{
        code: "SEM1",
        name: "Semester One",
        startDate: "2026-01-15T00:00:00.000Z",
        endDate: "2026-06-15T23:59:59.999Z"
      }]
    });
    assert.equal(created.statusCode, 201);
    const calendar = created.json();
    const published = await inject("POST", "/academic/calendars/" + calendar._id + "/publish");
    assert.equal(published.statusCode, 201);
    const publishedCalendar = published.json();

    const register = tenantContext.run(
      { tenantId, subjectId: "term-guard-timetable-worker" },
      () => mongo.withTransaction((session) => dependencies.register({
      calendarId: calendar._id,
      termCode: "SEM1",
      dependencyType: "timetable",
      dependencyId: "timetable-race-1"
    }, session))
    );
    const cancel = inject("PATCH", "/academic/calendars/" + calendar._id + "/terms/SEM1/cancel", {
      expectedUpdatedAt: publishedCalendar.updatedAt,
      reason: "The institution approved a revised term delivery schedule."
    });
    const [registrationResult, cancellationResult] = await Promise.allSettled([register, cancel]);

    const storedCalendar = await mongo.db.collection("academic_calendars").findOne({
      _id: calendar._id,
      tenantId
    });
    const activeDependencies = await mongo.db.collection("academic_term_dependencies").find({
      tenantId,
      calendarId: calendar._id,
      termCode: "SEM1",
      status: "active"
    }).toArray();
    assert.ok(storedCalendar);
    assert.ok(
      !(storedCalendar.terms[0].status === "cancelled" && activeDependencies.length > 0),
      "a cancelled term must never retain a concurrently registered active dependency"
    );
    assert.equal(cancellationResult.status, "fulfilled");
    assert.ok(
      registrationResult.status === "fulfilled" || cancellationResult.value.statusCode === 200,
      "either dependency registration or term cancellation must win the serialized race"
    );
    if (cancellationResult.value.statusCode === 200) {
      assert.equal(registrationResult.status, "rejected");
      assert.equal(storedCalendar.terms[0].status, "cancelled");
      assert.equal(activeDependencies.length, 0);
    } else {
      assert.equal(cancellationResult.value.statusCode, 409);
      assert.equal(registrationResult.status, "fulfilled");
      assert.equal(storedCalendar.terms[0].status, "scheduled");
      assert.equal(activeDependencies.length, 1);
    }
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
