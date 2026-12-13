const test = require("node:test");
const assert = require("node:assert/strict");
const { Test } = require("@nestjs/testing");
const { FastifyAdapter } = require("@nestjs/platform-fastify");
const { AppModule } = require("../dist/app.module");
const { MongoService } = require("../dist/database/mongo.service");
const { TRUSTED_CREDENTIAL_RESOLVER } = require("../dist/authentication/credential-resolver");

const datasetId = "123e4567-e89b-42d3-a456-426614174000";

test("tenant demo fixture HTTP API enforces verified membership and writes tenant-scoped outbox evidence", {
  skip: !process.env.MONGODB_REPLICA_SET_TEST_URI && "MongoDB replica-set test URI is not configured.",
  timeout: 90_000
}, async () => {
  const previousUri = process.env.MONGODB_URI;
  const previousDatabase = process.env.MONGODB_DATABASE;
  const databaseName = "ulms_demo_fixture_http_" + process.pid + "_" + Date.now();
  process.env.MONGODB_URI = process.env.MONGODB_REPLICA_SET_TEST_URI;
  process.env.MONGODB_DATABASE = databaseName;

  let app;
  try {
    const testingModule = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(TRUSTED_CREDENTIAL_RESOLVER)
      .useValue({
        isConfigured: () => true,
        resolve: async (credential, tenantHint) => {
          if (!["demo-fixture-integration-user", "demo-fixture-no-permission"].includes(credential)) return null;
          return {
            subjectId: "demo-fixture-integration-subject",
            tenantIds: ["university-demo-a"],
            ...(tenantHint === "university-demo-a" ? { activeTenantId: tenantHint } : {}),
            roles: ["student"],
            permissions: credential === "demo-fixture-integration-user" ? ["demo_data.consume"] : []
          };
        }
      })
      .compile();

    app = testingModule.createNestApplication(new FastifyAdapter());
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
    const mongo = app.get(MongoService, { strict: false });

    await mongo.db.collection("platform_demo_datasets").insertOne({
      datasetId,
      name: "Synthetic academic fixture",
      description: "Isolated synthetic test data.",
      environment: "TEST",
      enabled: true,
      hidden: false,
      createdBy: "mac-admin-test",
      createdAt: new Date(),
      updatedAt: new Date(),
      records: [{
        fixtureId: "demo-student-01",
        entityType: "student",
        demoOnly: true,
        displayName: "Synthetic Student 01",
        attributes: { studentCode: "DEMO-001", programme: "Computer Science", active: true }
      }]
    });

    const inject = (tenantId) => app.getHttpAdapter().getInstance().inject({
      method: "GET",
      url: "/tenant/demo-fixtures/" + datasetId,
      headers: {
        authorization: "Bearer demo-fixture-integration-user",
        "x-tenant-id": tenantId
      }
    });

    const success = await inject("university-demo-a");
    assert.equal(success.statusCode, 200);
    assert.equal(success.json().datasetId, datasetId);
    assert.equal(success.json().records[0].demoOnly, true);

    const events = await mongo.db.collection("outbox_events").find({
      tenantId: "university-demo-a",
      aggregateId: datasetId,
      eventType: "security.demo_data.consumed"
    }).toArray();
    assert.equal(events.length, 1);
    assert.equal(events[0].payload.actorSubjectId, "demo-fixture-integration-subject");

    const wrongTenant = await inject("university-demo-b");
    assert.equal(wrongTenant.statusCode, 403);

    const noPermission = await app.getHttpAdapter().getInstance().inject({
      method: "GET",
      url: "/tenant/demo-fixtures/" + datasetId,
      headers: {
        authorization: "Bearer demo-fixture-no-permission",
        "x-tenant-id": "university-demo-a"
      }
    });
    assert.equal(noPermission.statusCode, 403);

    const noCredential = await app.getHttpAdapter().getInstance().inject({
      method: "GET",
      url: "/tenant/demo-fixtures/" + datasetId
    });
    assert.equal(noCredential.statusCode, 401);
  } finally {
    if (app) {
      const mongo = app.get(MongoService, { strict: false });
      if (mongo?.isConnected) await mongo.db.dropDatabase();
      await app.close();
    }
    if (previousUri === undefined) delete process.env.MONGODB_URI;
    else process.env.MONGODB_URI = previousUri;
    if (previousDatabase === undefined) delete process.env.MONGODB_DATABASE;
    else process.env.MONGODB_DATABASE = previousDatabase;
  }
});
