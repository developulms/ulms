const test = require("node:test");
const assert = require("node:assert/strict");
const { Test } = require("@nestjs/testing");
const { FastifyAdapter } = require("@nestjs/platform-fastify");
const { AppModule } = require("../dist/app.module");
const { MongoService } = require("../dist/database/mongo.service");
const { TRUSTED_CREDENTIAL_RESOLVER } = require("../dist/authentication/credential-resolver");
const { OutboxWriter } = require("../dist/events/outbox-writer");

test("academic mutations roll back when their transactional outbox append fails", {
  skip: !process.env.MONGODB_REPLICA_SET_TEST_URI && "MongoDB replica-set test URI is not configured.",
  timeout: 90_000
}, async () => {
  const previousUri = process.env.MONGODB_URI;
  const previousDatabase = process.env.MONGODB_DATABASE;
  const databaseName = "ulms_academic_outbox_rollback_" + process.pid + "_" + Date.now();
  const tenantId = "university-rollback";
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
          if (credential !== "academic-rollback-user" || tenantHint !== tenantId) return null;
          return {
            subjectId: "academic-rollback-subject",
            tenantIds: [tenantId],
            activeTenantId: tenantId,
            roles: ["institution-admin"],
            permissions: [
              "academic.calendar.create",
              "academic.calendar.read",
              "academic.calendar.update",
              "academic.calendar.archive",
              "academic.calendar.reopen",
              "academic.calendar.term.activate",
              "academic.calendar.term.complete",
              "academic.calendar.publish",
              "academic.organization.create",
              "academic.organization.read"
            ],
            mfaVerified: true
          };
        }
      })
      .overrideProvider(OutboxWriter)
      .useValue({
        append: async () => { throw new Error("controlled outbox append failure"); }
      })
      .compile();

    app = testingModule.createNestApplication(new FastifyAdapter());
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
    mongo = app.get(MongoService, { strict: false });

    const inject = (method, url, payload) =>
      app.getHttpAdapter().getInstance().inject({
        method,
        url,
        headers: {
          authorization: "Bearer academic-rollback-user",
          "x-tenant-id": tenantId
        },
        ...(payload === undefined ? {} : { payload })
      });

    const calendarCreate = await inject("POST", "/academic/calendars", {
      academicYearCode: "AY-ROLLBACK",
      name: "Rollback Academic Year",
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
    assert.equal(calendarCreate.statusCode, 500);
    assert.equal(await mongo.db.collection("academic_calendars").countDocuments({ tenantId }), 0);
    assert.equal(await mongo.db.collection("academic_calendar_revisions").countDocuments({ tenantId }), 0);

    const organizationCreate = await inject("POST", "/academic/organizations", {
      code: "ROLLBACK",
      name: "Rollback Campus",
      type: "campus"
    });
    assert.equal(organizationCreate.statusCode, 500);
    assert.equal(await mongo.db.collection("academic_organizations").countDocuments({ tenantId }), 0);

    const now = new Date();
    const calendarId = "calendar-publish-rollback";
    await mongo.db.collection("academic_calendars").insertOne({
      _id: calendarId,
      tenantId,
      academicYearCode: "AY-PUBLISH-ROLLBACK",
      name: "Publish Rollback Calendar",
      timezone: "Africa/Kampala",
      startDate: new Date("2026-01-01T00:00:00.000Z"),
      endDate: new Date("2026-12-31T23:59:59.999Z"),
      status: "draft",
      terms: [{
        code: "SEM1",
        name: "Semester One",
        startDate: new Date("2026-01-15T00:00:00.000Z"),
        endDate: new Date("2026-06-15T23:59:59.999Z"),
        status: "scheduled"
      }],
      createdBy: "academic-rollback-subject",
      updatedBy: "academic-rollback-subject",
      createdAt: now,
      updatedAt: now
    });

    const publish = await inject("POST", "/academic/calendars/" + calendarId + "/publish");
    assert.equal(publish.statusCode, 500);
    const afterPublish = await mongo.db.collection("academic_calendars").findOne({ _id: calendarId, tenantId });
    assert.equal(afterPublish.status, "draft");
    assert.equal(afterPublish.publishedAt, undefined);
    assert.equal(await mongo.db.collection("academic_calendar_revisions").countDocuments({ tenantId }), 0);

    const metadataUpdate = await inject("PATCH", "/academic/calendars/" + calendarId, {
      academicYearCode: "AY-ROLLBACK-UPDATED",
      name: "Metadata Must Roll Back",
      timezone: "Europe/Amsterdam",
      startDate: "2026-01-01T00:00:00.000Z",
      endDate: "2026-12-31T23:59:59.999Z",
      expectedUpdatedAt: now.toISOString()
    });
    assert.equal(metadataUpdate.statusCode, 500);
    const afterMetadataFailure = await mongo.db.collection("academic_calendars").findOne({ _id: calendarId, tenantId });
    assert.equal(afterMetadataFailure.academicYearCode, "AY-PUBLISH-ROLLBACK");
    assert.equal(afterMetadataFailure.name, "Publish Rollback Calendar");
    assert.equal(afterMetadataFailure.timezone, "Africa/Kampala");
    assert.equal(afterMetadataFailure.updatedAt.toISOString(), now.toISOString());
    assert.equal(await mongo.db.collection("academic_calendar_revisions").countDocuments({ tenantId }), 0);

    await mongo.db.collection("academic_calendars").updateOne(
      { _id: calendarId, tenantId },
      { $set: { status: "published", publishedAt: now, "terms.0.status": "completed" } }
    );
    const archiveFailure = await inject("PATCH", "/academic/calendars/" + calendarId + "/archive", {
      expectedUpdatedAt: now.toISOString()
    });
    assert.equal(archiveFailure.statusCode, 500);
    const afterArchiveFailure = await mongo.db.collection("academic_calendars").findOne({ _id: calendarId, tenantId });
    assert.equal(afterArchiveFailure.status, "published");
    assert.equal(afterArchiveFailure.updatedAt.toISOString(), now.toISOString());
    assert.equal(await mongo.db.collection("academic_calendar_revisions").countDocuments({ tenantId }), 0);

    await mongo.db.collection("academic_calendars").updateOne(
      { _id: calendarId, tenantId },
      { $set: { status: "archived" } }
    );
    const reopenFailure = await inject("PATCH", "/academic/calendars/" + calendarId + "/reopen", {
      expectedUpdatedAt: now.toISOString()
    });
    assert.equal(reopenFailure.statusCode, 500);
    const afterReopenFailure = await mongo.db.collection("academic_calendars").findOne({ _id: calendarId, tenantId });
    assert.equal(afterReopenFailure.status, "archived");
    assert.equal(afterReopenFailure.updatedAt.toISOString(), now.toISOString());
    assert.equal(await mongo.db.collection("academic_calendar_revisions").countDocuments({ tenantId }), 0);

    await mongo.db.collection("academic_calendars").updateOne(
      { _id: calendarId, tenantId },
      { $set: { "terms.0.status": "scheduled" } }
    );
    const activateFailure = await inject(
      "PATCH", "/academic/calendars/" + calendarId + "/terms/SEM1/activate", {
        expectedUpdatedAt: now.toISOString()
      }
    );
    assert.equal(activateFailure.statusCode, 500);
    const afterActivationFailure = await mongo.db.collection("academic_calendars").findOne({ _id: calendarId, tenantId });
    assert.equal(afterActivationFailure.terms[0].status, "scheduled");
    assert.equal(afterActivationFailure.updatedAt.toISOString(), now.toISOString());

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
