const test = require("node:test");
const assert = require("node:assert/strict");
const { MacDeploymentQueueRepository } = require("../dist/mac/mac-deployment-queue.repository");
const { TenantContextService } = require("../dist/tenancy/tenant-context.service");

const identity = Object.freeze({
  workerId: "worker-01",
  correlationId: "correlation-01"
});

function harness({ candidates, current, modifiedCount = 1, deniedPermission = null }) {
  const calls = { discovery: [], reads: [], updates: [], audits: [], contexts: [] };
  const collection = {
    find(filter, options) {
      calls.discovery.push({ filter, options });
      const cursor = {
        sort(sort) { calls.sort = sort; return this; },
        limit(limit) { calls.limit = limit; return this; },
        async toArray() { return candidates; }
      };
      return cursor;
    },
    async findOne(filter) {
      calls.reads.push(filter);
      return current;
    },
    async updateOne(filter, update) {
      calls.updates.push({ filter, update });
      return { acknowledged: true, matchedCount: modifiedCount, modifiedCount };
    }
  };
  const workerContext = {
    require() { return identity; },
    assertPermission(permission) {
      calls.permissions = [...(calls.permissions || []), permission];
      if (permission === deniedPermission) throw new Error("permission denied");
    }
  };
  const tenantContext = new TenantContextService();
  const audit = {
    async append(action, resourceType, resourceId, outcome) {
      calls.audits.push({ action, resourceType, resourceId, outcome });
      return "audit-event";
    }
  };
  const repository = new MacDeploymentQueueRepository(
    { db: { collection: () => collection } },
    workerContext,
    tenantContext,
    audit
  );
  return { repository, calls };
}

function candidate(overrides = {}) {
  return { tenantId: "tenant-123", operationId: "operation-123", version: 4, ...overrides };
}

function operation(overrides = {}) {
  return {
    _id: "mongo-id",
    tenantId: "tenant-123",
    operationId: "operation-123",
    state: "queued",
    version: 4,
    createdAt: "2026-12-24T06:00:00.000Z",
    updatedAt: "2026-12-24T06:00:00.000Z",
    ...overrides
  };
}

test("claims a valid queue item only after re-entering its trusted tenant context", async () => {
  const { repository, calls } = harness({
    candidates: [candidate()],
    current: operation()
  });

  const claims = await repository.claimQueuedBatch();

  assert.equal(claims.length, 1);
  assert.equal(claims[0].tenantId, "tenant-123");
  assert.equal(claims[0].operationId, "operation-123");
  assert.equal(claims[0].workerId, "worker-01");
  assert.equal(claims[0].fencingToken, 1);
  assert.equal(calls.reads.length, 1);
  assert.equal(calls.reads[0].tenantId, "tenant-123");
  assert.equal(calls.updates.length, 1);
  assert.equal(calls.updates[0].filter.tenantId, "tenant-123");
  assert.equal(calls.updates[0].filter.version, 4);
  assert.equal(calls.updates[0].update.$inc.version, 1);
  assert.deepEqual(calls.permissions, [
    "mac.operations.discover",
    "mac.operations.claim",
    "audit.write"
  ]);
  assert.deepEqual(calls.audits.map(item => item.outcome), ["started", "succeeded"]);
});

test("skips malformed tenant and operation identifiers without creating tenant contexts", async () => {
  const { repository, calls } = harness({
    candidates: [
      candidate({ tenantId: " tenant-123 " }),
      candidate({ tenantId: "tenant-123", operationId: "short" })
    ],
    current: operation()
  });

  const claims = await repository.claimQueuedBatch();

  assert.deepEqual(claims, []);
  assert.equal(calls.reads.length, 0);
  assert.equal(calls.updates.length, 0);
  assert.deepEqual(calls.audits.map(item => item.outcome), ["started", "succeeded"]);
});

test("does not claim when the candidate version changed after global discovery", async () => {
  const { repository, calls } = harness({
    candidates: [candidate()],
    current: operation({ version: 5 })
  });

  const claims = await repository.claimQueuedBatch();

  assert.deepEqual(claims, []);
  assert.equal(calls.reads[0].tenantId, "tenant-123");
  assert.equal(calls.updates.length, 0);
});

test("treats a failed compare-and-set as a lost concurrent claim", async () => {
  const { repository, calls } = harness({
    candidates: [candidate()],
    current: operation(),
    modifiedCount: 0
  });

  const claims = await repository.claimQueuedBatch();

  assert.deepEqual(claims, []);
  assert.equal(calls.updates.length, 1);
  assert.deepEqual(calls.audits.map(item => item.outcome), ["started", "succeeded"]);
});

test("does not discover queue items when worker claim permission is missing", async () => {
  const { repository, calls } = harness({
    candidates: [candidate()],
    current: operation(),
    deniedPermission: "mac.operations.claim"
  });

  await assert.rejects(repository.claimQueuedBatch(), /permission denied/);

  assert.equal(calls.discovery.length, 0);
  assert.equal(calls.reads.length, 0);
  assert.equal(calls.updates.length, 0);
  assert.equal(calls.audits.length, 0);
});

test("does not steal a lease that is still active", async () => {
  const activeLease = {
    workerId: "other-worker",
    fencingToken: 1,
    expiresAt: new Date(Date.now() + 60_000).toISOString()
  };
  const { repository, calls } = harness({
    candidates: [candidate()],
    current: operation({ lease: activeLease })
  });

  const claims = await repository.claimQueuedBatch();

  assert.deepEqual(claims, []);
  assert.equal(calls.updates.length, 0);
});

test("rejects unbounded batch and lease durations before queue discovery", async () => {
  const { repository, calls } = harness({ candidates: [], current: null });

  await assert.rejects(repository.claimQueuedBatch(101), /between 1 and 100/);
  await assert.rejects(repository.claimQueuedBatch(1, 300_001), /between 10 seconds and 5 minutes/);

  assert.equal(calls.discovery.length, 0);
  assert.equal(calls.audits.length, 0);
});
