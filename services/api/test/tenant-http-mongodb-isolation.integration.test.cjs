const test = require("node:test");
const assert = require("node:assert/strict");
const { Test } = require("@nestjs/testing");
const {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Patch,
  Post
} = require("@nestjs/common");
const { FastifyAdapter } = require("@nestjs/platform-fastify");
const { AppModule } = require("../dist/app.module");
const { MongoService } = require("../dist/database/mongo.service");
const { TenantMongoCollectionFactory } = require("../dist/tenancy/tenant-mongo-collection.factory");
const { TRUSTED_CREDENTIAL_RESOLVER } = require("../dist/authentication/credential-resolver");

const collectionName = "tenant_http_isolation_" + process.pid;
const tenantIds = ["university-a", "university-b"];

class TenantIsolationTestController {
  constructor(collectionFactory) {
    this.collectionFactory = collectionFactory;
  }

  collection() {
    return this.collectionFactory.forCollection(collectionName);
  }

  async list() {
    return this.collection().find({}).sort({ _id: 1 }).toArray();
  }

  async create(body) {
    return this.collection().insertOne({
      _id: body.id,
      value: body.value,
      ...(body.tenantId === undefined ? {} : { tenantId: body.tenantId })
    });
  }

  async get(id) {
    return this.collection().findOne({ _id: id });
  }

  async update(id, body) {
    const result = await this.collection().updateOne(
      { _id: id },
      { $set: { value: body.value } }
    );
    return { matchedCount: result.matchedCount, modifiedCount: result.modifiedCount };
  }
}

Controller("integration/tenant-records")(TenantIsolationTestController);
Inject(TenantMongoCollectionFactory)(TenantIsolationTestController, undefined, 0);
Get("records")(TenantIsolationTestController.prototype, "list",
  Object.getOwnPropertyDescriptor(TenantIsolationTestController.prototype, "list"));
Post("records")(TenantIsolationTestController.prototype, "create",
  Object.getOwnPropertyDescriptor(TenantIsolationTestController.prototype, "create"));
Body()(TenantIsolationTestController.prototype, "create", 0);
Get("records/:id")(TenantIsolationTestController.prototype, "get",
  Object.getOwnPropertyDescriptor(TenantIsolationTestController.prototype, "get"));
Param("id")(TenantIsolationTestController.prototype, "get", 0);
Patch("records/:id")(TenantIsolationTestController.prototype, "update",
  Object.getOwnPropertyDescriptor(TenantIsolationTestController.prototype, "update"));
Param("id")(TenantIsolationTestController.prototype, "update", 0);
Body()(TenantIsolationTestController.prototype, "update", 1);

function headers(tenantId) {
  return {
    authorization: "Bearer integration-user",
    ...(tenantId === undefined ? {} : { "x-tenant-id": tenantId })
  };
}

test("guarded Fastify HTTP requests isolate tenant reads and writes against a live MongoDB replica set", {
  skip: !process.env.MONGODB_REPLICA_SET_TEST_URI,
  timeout: 60_000
}, async () => {
  const previousUri = process.env.MONGODB_URI;
  const previousDatabase = process.env.MONGODB_DATABASE;
  const databaseName = "ulms_http_tenant_" + process.pid + "_" + Date.now();
  process.env.MONGODB_URI = process.env.MONGODB_REPLICA_SET_TEST_URI;
  process.env.MONGODB_DATABASE = databaseName;

  let app;
  let mongo;
  try {
    const testingModule = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [TenantIsolationTestController]
    })
      .overrideProvider(TRUSTED_CREDENTIAL_RESOLVER)
      .useValue({
        isConfigured: () => true,
        resolve: async (credential, tenantHint) => {
          if (credential !== "integration-user") return null;
          const selectedTenant = tenantIds.includes(tenantHint) ? tenantHint : undefined;
          return {
            subjectId: "integration-subject",
            tenantIds,
            ...(selectedTenant ? {
              activeTenantId: selectedTenant,
              roles: selectedTenant === "university-a" ? ["student"] : ["lecturer"],
              permissions: selectedTenant === "university-a"
                ? ["learning.content.read", "learning.content.write"]
                : ["academic.course.read", "academic.course.write"]
            } : {}),
            mfaVerified: true
          };
        }
      })
      .compile();

    app = testingModule.createNestApplication(new FastifyAdapter());
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
    mongo = app.get(MongoService, { strict: false });

    const inject = (method, url, tenantId, payload) =>
      app.getHttpAdapter().getInstance().inject({
        method,
        url,
        headers: headers(tenantId),
        ...(payload === undefined ? {} : { payload })
      });

    const createA = await inject("POST", "/integration/tenant-records/records", "university-a", {
      id: "record-a",
      value: "private-to-a"
    });
    assert.equal(createA.statusCode, 201);

    const createB = await inject("POST", "/integration/tenant-records/records", "university-b", {
      id: "record-b",
      value: "private-to-b"
    });
    assert.equal(createB.statusCode, 201);

    const listA = await inject("GET", "/integration/tenant-records/records", "university-a");
    assert.equal(listA.statusCode, 200);
    assert.deepEqual(listA.json().map((record) => record._id), ["record-a"]);

    const listB = await inject("GET", "/integration/tenant-records/records", "university-b");
    assert.equal(listB.statusCode, 200);
    assert.deepEqual(listB.json().map((record) => record._id), ["record-b"]);

    const crossTenantRead = await inject(
      "GET",
      "/integration/tenant-records/records/record-b",
      "university-a"
    );
    assert.equal(crossTenantRead.statusCode, 200);
    assert.equal(crossTenantRead.json(), null);

    const crossTenantUpdate = await inject(
      "PATCH",
      "/integration/tenant-records/records/record-b",
      "university-a",
      { value: "tampered-by-a" }
    );
    assert.equal(crossTenantUpdate.statusCode, 200);
    assert.equal(crossTenantUpdate.json().matchedCount, 0);

    const ownTenantUpdate = await inject(
      "PATCH",
      "/integration/tenant-records/records/record-b",
      "university-b",
      { value: "updated-by-b" }
    );
    assert.equal(ownTenantUpdate.statusCode, 200);
    assert.equal(ownTenantUpdate.json().matchedCount, 1);

    const spoofedTenantInsert = await inject(
      "POST",
      "/integration/tenant-records/records",
      "university-a",
      { id: "spoofed", value: "wrong-tenant", tenantId: "university-b" }
    );
    assert.equal(spoofedTenantInsert.statusCode, 403);

    const unauthorizedTenant = await inject(
      "GET",
      "/integration/tenant-records/records",
      "university-c"
    );
    assert.equal(unauthorizedTenant.statusCode, 403);

    const missingTenantSelection = await inject(
      "GET",
      "/integration/tenant-records/records",
      undefined
    );
    assert.equal(missingTenantSelection.statusCode, 400);

    const noCredential = await app.getHttpAdapter().getInstance().inject({
      method: "GET",
      url: "/integration/tenant-records/records"
    });
    assert.equal(noCredential.statusCode, 401);
  } finally {
    try {
      if (mongo?.isConnected) {
        await mongo.db.dropDatabase();
      }
    } finally {
      if (app) await app.close();
      if (previousUri === undefined) delete process.env.MONGODB_URI;
      else process.env.MONGODB_URI = previousUri;
      if (previousDatabase === undefined) delete process.env.MONGODB_DATABASE;
      else process.env.MONGODB_DATABASE = previousDatabase;
    }
  }
});
