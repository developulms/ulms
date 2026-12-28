const test = require("node:test");
const assert = require("node:assert/strict");
const { MongoClient } = require("mongodb");
const { MongoService } = require("../dist/database/mongo.service");
const { TenantContextService } = require("../dist/tenancy/tenant-context.service");
const { TenantMongoCollectionFactory } = require("../dist/tenancy/tenant-mongo-collection.factory");
const { MacDeploymentOperationService } = require("../dist/mac/mac-deployment-operation.service");
const { OutboxWriter } = require("../dist/events/outbox-writer");
const { macDeploymentOperationsMigration } = require("../dist/database/migrations/0061-mac-deployment-operations");

const uri = process.env.MONGODB_REPLICA_SET_TEST_URI;
const databaseName = process.env.MONGODB_REPLICA_SET_TEST_DATABASE || "ulms_mac_deployment_integration_test";

test("MAC deployment operation persistence enforces tenant isolation, CAS, idempotency and lease fencing",
  { skip: !uri ? "MONGODB_REPLICA_SET_TEST_URI is not configured" : false },
  async () => {
    const client = new MongoClient(uri, { appName: "ulms-mac-integration-test" });
    await client.connect();
    const database = client.db(databaseName);
    const collectionName = "mac_deployment_operations";
    const raw = database.collection(collectionName);
    const tenantContext = new TenantContextService();
    const mongo = new MongoService();
    // Supply the connected test database to the same production repository factory.
    mongo.database = database;
    mongo.client = client;
    const factory = new TenantMongoCollectionFactory(mongo, tenantContext);
    const outboxWriter = new OutboxWriter(tenantContext, factory);
    const service = new MacDeploymentOperationService(mongo, factory, tenantContext, outboxWriter);
    const tenantId = "tenant-mac-integration-01";
    const subjectId = "test-operator-01";
    const operationId = "operation-mac-integration-0001";
    const idempotencyKey = "idem-mac-integration-0001";
    const t0 = "2026-12-23T10:00:00Z";

    const asTenant = (id, callback, subject = subjectId) => tenantContext.run({ tenantId: id, subjectId: subject }, callback);
    const transition = (state, version, occurredAt) => asTenant(tenantId, () =>
      service.transition(tenantId, operationId, {
        targetState: state,
        expectedVersion: version,
        idempotencyKey,
        occurredAt,
        reason: "Integration test verifies the operation lifecycle."
      })
    );

    try {
      await raw.deleteMany({});
      await macDeploymentOperationsMigration.up(database);
      const migrationIndexes = await raw.listIndexes().toArray();
      assert.ok(migrationIndexes.some(index => index.name === "uq_mac_deployment_tenant_operation"));
      assert.ok(migrationIndexes.some(index => index.name === "uq_mac_deployment_tenant_idempotency"));
      await service.onModuleInit();

      let hostileTrapCalls = 0;
      const hostileInput = new Proxy({}, { get() { hostileTrapCalls += 1; throw new Error("input trap"); } });
      await assert.rejects(asTenant(tenantId, () => service.create(hostileInput)),
        error => error && error.getStatus && error.getStatus() === 409);
      assert.equal(hostileTrapCalls, 0, "proxy-backed request rejected before traps run");

      const hostilePayload = new Proxy({}, { ownKeys() { hostileTrapCalls += 1; throw new Error("payload trap"); } });
      await assert.rejects(asTenant(tenantId, () => service.create({
        operationId: "operation-mac-hostile-payload-0001", tenantId, idempotencyKey: "idem-mac-hostile-payload-0001",
        actorId: subjectId, occurredAt: t0, reason: "Reject hostile deployment payload.", payload: hostilePayload
      })), error => error && error.getStatus && error.getStatus() === 409);
      assert.equal(hostileTrapCalls, 0, "nested proxy-backed payload rejected before traps run");

      await assert.rejects(asTenant(tenantId, () => service.create({
        operationId: "operation-mac-spoofed-actor-0001", tenantId, idempotencyKey: "idem-mac-spoofed-actor-0001",
        actorId: "spoofed-actor", occurredAt: t0, reason: "Reject spoofed deployment actor.", payload: { environment: "test" }
      })), error => error && error.getStatus && error.getStatus() === 403);

      const created = await asTenant(tenantId, () => service.create({
        operationId,
        tenantId,
        idempotencyKey,
        actorId: subjectId,
        occurredAt: t0,
        reason: "Create integration test operation.",
        payload: { environment: "test", provider: "fixture" }
      }));
      assert.equal(created.state, "requested");
      assert.equal(created.version, 0);
      assert.equal(await database.collection("outbox_events").countDocuments({ tenantId, aggregateId: operationId }), 1, "creation and outbox event commit together");

      const replayed = await asTenant(tenantId, () => service.create({
        operationId,
        tenantId,
        idempotencyKey,
        actorId: subjectId,
        occurredAt: t0,
        reason: "Create integration test operation.",
        payload: { environment: "test", provider: "fixture" }
      }));
      assert.equal(replayed.operationId, created.operationId);
      assert.equal(replayed.version, created.version);

      await assert.rejects(
        asTenant(tenantId, () => service.create({
          operationId: "operation-mac-integration-0002",
          tenantId,
          idempotencyKey,
          actorId: subjectId,
          occurredAt: t0,
          reason: "Reuse tenant idempotency key.",
          payload: { environment: "test", provider: "different-fixture" }
        })),
        error => error && error.getStatus && error.getStatus() === 409
      );

      await assert.rejects(
        asTenant("tenant-mac-integration-02", () => service.get("tenant-mac-integration-02", operationId)),
        error => error && error.getStatus && error.getStatus() === 404
      );

      await transition("validated", 0, "2026-12-23T10:00:01Z");
      const concurrent = await Promise.allSettled([
        transition("awaiting-approval", 1, "2026-12-23T10:00:02Z"),
        transition("approved", 1, "2026-12-23T10:00:02Z")
      ]);
      assert.equal(concurrent.filter(result => result.status === "fulfilled").length, 1);
      assert.equal(concurrent.filter(result => result.status === "rejected").length, 1);

      let current = await asTenant(tenantId, () => service.get(tenantId, operationId));
      if (current.state === "awaiting-approval") {
        current = await transition("approved", current.version, "2026-12-23T10:00:03Z");
      }
      current = await transition("queued", current.version, "2026-12-23T10:00:04Z");
      assert.equal(current.state, "queued");

      const firstLease = {
        workerId: "worker-mac-integration-01",
        fencingToken: 1,
        expiresAt: "2026-12-23T10:04:00Z"
      };
      const firstClaim = await asTenant(tenantId, () => service.claimLease(tenantId, operationId, firstLease,
        "2026-12-23T10:00:05Z", 0), firstLease.workerId);
      assert.equal(firstClaim.leaseHistory.length, 1);
      assert.deepEqual(firstClaim.leaseHistory[0], {
        workerId: firstLease.workerId,
        fencingToken: 1,
        claimedAt: "2026-12-23T10:00:05Z",
        expiresAt: firstLease.expiresAt,
        previousFencingToken: 0
      });

      await assert.rejects(
        asTenant(tenantId, () => service.claimLease(tenantId, operationId, {
          workerId: "worker-mac-integration-02",
          fencingToken: 2,
          expiresAt: "2026-12-23T10:05:00Z"
        }, "2026-12-23T10:00:06Z", 1), "worker-mac-integration-02"),
        error => error && error.getStatus && error.getStatus() === 409
      );

      const reclaimed = await asTenant(tenantId, () => service.claimLease(tenantId, operationId, {
        workerId: "worker-mac-integration-02",
        fencingToken: 2,
        expiresAt: "2026-12-23T10:08:00Z"
      }, "2026-12-23T10:04:01Z", 1), "worker-mac-integration-02");
      assert.equal(reclaimed.lease.workerId, "worker-mac-integration-02");
      assert.equal(reclaimed.lease.fencingToken, 2);
      assert.equal(reclaimed.leaseHistory.length, 2, "lease claim and reclaim are both retained");
      assert.deepEqual(reclaimed.leaseHistory[1], {
        workerId: "worker-mac-integration-02",
        fencingToken: 2,
        claimedAt: "2026-12-23T10:04:01Z",
        expiresAt: "2026-12-23T10:08:00Z",
        previousFencingToken: 1
      });
      assert.ok(await database.collection("outbox_events").countDocuments({ tenantId, aggregateId: operationId }) >= 5,
        "operation state changes and worker lease claims emit transactional outbox events");
    } finally {
      const outbox = database.collection("outbox_events");
      const eventRows = await outbox.find({ tenantId, aggregateId: operationId }).toArray();
      await database.collection("tenant_activity_events").deleteMany({ _id: { $in: eventRows.map(event => event._id) } });
      await outbox.deleteMany({ tenantId, aggregateId: operationId });
      await raw.deleteMany({ tenantId, operationId });
      await client.close();
    }
  }
);
