const test = require("node:test");
const assert = require("node:assert/strict");
const {
  Body,
  Controller,
  Get,
  Inject,
  Module,
  Post,
  UnauthorizedException
} = require("@nestjs/common");
const { APP_GUARD, APP_INTERCEPTOR, NestFactory } = require("@nestjs/core");
const { FastifyAdapter } = require("@nestjs/platform-fastify");
const { MongoService } = require("../dist/database/mongo.service");
const { TenantContextGuard } = require("../dist/tenancy/tenant-context.guard");
const { TenantContextInterceptor } = require("../dist/tenancy/tenant-context.interceptor");
const { TenantContextService } = require("../dist/tenancy/tenant-context.service");
const { TenantMongoCollectionFactory } = require("../dist/tenancy/tenant-mongo-collection.factory");

const collectionName = "tenant_http_isolation_records";

class TestAuthenticationGuard {
  canActivate(context) {
    const request = context.switchToHttp().getRequest();
    const credential = request.headers.authorization;
    const identities = {
      "Bearer integration-actor-a": {
        subjectId: "integration-actor-a",
        tenantIds: ["integration-tenant-a"],
        activeTenantId: "integration-tenant-a",
        roles: [],
        permissions: []
      },
      "Bearer integration-actor-b": {
        subjectId: "integration-actor-b",
        tenantIds: ["integration-tenant-b"],
        activeTenantId: "integration-tenant-b",
        roles: [],
        permissions: []
      }
    };
    const principal = identities[credential];
    if (!principal) throw new UnauthorizedException("A valid integration-test credential is required.");
    request.user = Object.freeze({
      ...principal,
      tenantIds: Object.freeze([...principal.tenantIds]),
      roles: Object.freeze([]),
      permissions: Object.freeze([])
    });
    return true;
  }
}

class TenantHttpProbeController {
  constructor(collections) {
    this.records = collections.forCollection(collectionName);
  }

  async list() {
    return this.records.find({}).sort({ recordId: 1 }).toArray();
  }

  async create(body) {
    if (!body || typeof body.recordId !== "string" || !/^[a-z0-9-]{1,64}$/.test(body.recordId) ||
        typeof body.value !== "string" || body.value.length > 256) {
      const { BadRequestException } = require("@nestjs/common");
      throw new BadRequestException("A bounded recordId and value are required.");
    }
    await this.records.insertOne({ recordId: body.recordId, value: body.value });
    return { recordId: body.recordId };
  }
}
Inject(TenantMongoCollectionFactory)(TenantHttpProbeController, undefined, 0);
Controller("integration/tenant-records")(TenantHttpProbeController);
Get()(TenantHttpProbeController.prototype, "list", Object.getOwnPropertyDescriptor(TenantHttpProbeController.prototype, "list"));
Post()(TenantHttpProbeController.prototype, "create", Object.getOwnPropertyDescriptor(TenantHttpProbeController.prototype, "create"));
Body()(TenantHttpProbeController.prototype, "create", 0);

class TenantHttpReplicaSetTestModule {}
Module({
  controllers: [TenantHttpProbeController],
  providers: [
    MongoService,
    TenantContextService,
    TenantMongoCollectionFactory,
    { provide: APP_GUARD, useClass: TestAuthenticationGuard },
    { provide: APP_GUARD, useClass: TenantContextGuard },
    { provide: APP_INTERCEPTOR, useClass: TenantContextInterceptor }
  ]
})(TenantHttpReplicaSetTestModule);

test("HTTP tenant isolation is enforced against a real MongoDB replica set", {
  skip: process.env.MONGODB_REPLICA_SET_TEST_URI ? false : "MONGODB_REPLICA_SET_TEST_URI is not configured"
}, async () => {
  const previous = {
    uri: process.env.MONGODB_URI,
    database: process.env.MONGODB_DATABASE
  };
  process.env.MONGODB_URI = process.env.MONGODB_REPLICA_SET_TEST_URI;
  process.env.MONGODB_DATABASE = process.env.MONGODB_REPLICA_SET_TEST_DATABASE || "ulms_replica_set_integration_test";

  let app;
  try {
    app = await NestFactory.create(TenantHttpReplicaSetTestModule, new FastifyAdapter(), { logger: false });
    await app.listen(0, "127.0.0.1");
    const baseUrl = await app.getUrl();
    const mongo = app.get(MongoService);
    const rawCollection = mongo.db.collection(collectionName);
    await rawCollection.deleteMany({});

    const call = (credential, tenantId, method, body) => fetch(`${baseUrl}/integration/tenant-records`, {
      method,
      headers: {
        authorization: credential,
        "x-tenant-id": tenantId,
        ...(body ? { "content-type": "application/json" } : {})
      },
      ...(body ? { body: JSON.stringify(body) } : {})
    });

    const createA = await call("Bearer integration-actor-a", "integration-tenant-a", "POST", {
      recordId: "a-record", value: "private to tenant A"
    });
    assert.equal(createA.status, 201);
    const createB = await call("Bearer integration-actor-b", "integration-tenant-b", "POST", {
      recordId: "b-record", value: "private to tenant B"
    });
    assert.equal(createB.status, 201);

    const [readA, readB] = await Promise.all([
      call("Bearer integration-actor-a", "integration-tenant-a", "GET"),
      call("Bearer integration-actor-b", "integration-tenant-b", "GET")
    ]);
    assert.equal(readA.status, 200);
    assert.equal(readB.status, 200);
    assert.deepEqual((await readA.json()).map((record) => record.recordId), ["a-record"]);
    assert.deepEqual((await readB.json()).map((record) => record.recordId), ["b-record"]);

    const crossTenant = await call("Bearer integration-actor-a", "integration-tenant-b", "GET");
    assert.equal(crossTenant.status, 403);
    const unauthenticated = await call("", "integration-tenant-a", "GET");
    assert.equal(unauthenticated.status, 401);

    const concurrent = await Promise.all(Array.from({ length: 20 }, (_, index) => {
      const isA = index % 2 === 0;
      return call(
        isA ? "Bearer integration-actor-a" : "Bearer integration-actor-b",
        isA ? "integration-tenant-a" : "integration-tenant-b",
        "GET"
      ).then(async (response) => ({ status: response.status, records: await response.json(), isA }));
    }));
    for (const result of concurrent) {
      assert.equal(result.status, 200);
      assert.deepEqual(
        result.records.map((record) => record.recordId),
        [result.isA ? "a-record" : "b-record"],
        "concurrent HTTP requests must never observe another tenant's documents"
      );
    }

    const stored = await rawCollection.find({}).sort({ recordId: 1 }).toArray();
    assert.deepEqual(
      stored.map((record) => ({ recordId: record.recordId, tenantId: record.tenantId })),
      [
        { recordId: "a-record", tenantId: "integration-tenant-a" },
        { recordId: "b-record", tenantId: "integration-tenant-b" }
      ]
    );
  } finally {
    if (app) {
      try {
        await app.get(MongoService).db.collection(collectionName).deleteMany({});
      } catch {
        // Preserve the original test failure; teardown still closes the app.
      }
      await app.close();
    }
    if (previous.uri === undefined) delete process.env.MONGODB_URI;
    else process.env.MONGODB_URI = previous.uri;
    if (previous.database === undefined) delete process.env.MONGODB_DATABASE;
    else process.env.MONGODB_DATABASE = previous.database;
  }
});
