import test from "node:test";
import assert from "node:assert/strict";
import { createOfflineSyncEngine } from "./offline-sync-engine.mjs";

function memoryStorage() {
  const entries = new Map();
  return {
    entries,
    async put(entry) {
      if (entries.has(entry.key)) return false;
      entries.set(entry.key, structuredClone(entry));
      return true;
    },
    async listScope(scope) {
      return [...entries.values()].filter(entry => entry.scope === scope).map(entry => structuredClone(entry));
    },
    async claim({ scope, workerId, now, leaseMs, limit }) {
      const eligible = [...entries.values()].filter(entry =>
        entry.scope === scope &&
        (entry.status === "queued" || entry.status === "retry" || (entry.status === "sending" && entry.leaseExpiresAt <= now)) &&
        entry.nextAttemptAt <= now
      ).sort((a, b) => a.createdAt - b.createdAt).slice(0, limit);
      return eligible.map(entry => {
        const claimed = { ...entry, status: "sending", leaseOwner: workerId, leaseExpiresAt: now + leaseMs };
        entries.set(entry.key, structuredClone(claimed));
        return structuredClone(claimed);
      });
    },
    async settle({ key, workerId, patch }) {
      const entry = entries.get(key);
      if (!entry || entry.status !== "sending" || entry.leaseOwner !== workerId) return false;
      entries.set(key, { ...entry, ...patch });
      return true;
    }
  };
}

const base = {
  tenantId: "tenant-a", subjectId: "student-1",
  operation: "assignment-draft.save", resourceId: "assignment-1",
  idempotencyKey: "submission-1", payload: { text: "Draft answer" }
};

test("queues a tenant/user-scoped operation without persisting credentials", async () => {
  const storage = memoryStorage();
  const engine = createOfflineSyncEngine({ storage, transport: { send: async () => ({ status: 204 }) }, now: () => 1000 });
  const result = await engine.enqueue(base);
  assert.equal(result.status, "queued");
  assert.equal(storage.entries.size, 1);
  assert.equal(storage.entries.values().next().value.subjectId, "student-1");
  assert.equal(storage.entries.values().next().value.leaseOwner, null);
});

test("rejects unapproved operations, malformed IDs and sensitive payload fields", async () => {
  const engine = createOfflineSyncEngine({ storage: memoryStorage(), transport: { send: async () => ({ status: 204 }) }, now: () => 1000 });
  await assert.rejects(engine.enqueue({ ...base, operation: "grade.publish" }), /OFFLINE_SYNC_OPERATION_INVALID/);
  await assert.rejects(engine.enqueue({ ...base, resourceId: "../other" }), /OFFLINE_SYNC_OPERATION_INVALID/);
  await assert.rejects(engine.enqueue({ ...base, payload: { text: "x", accessToken: "secret" } }), /OFFLINE_SYNC_SENSITIVE_FIELD_REJECTED/);
  await assert.rejects(engine.enqueue({ ...base, payload: ["not", "an", "object"] }), /OFFLINE_SYNC_PAYLOAD_INVALID/);
});

test("is idempotent within a tenant/user scope", async () => {
  const storage = memoryStorage();
  const engine = createOfflineSyncEngine({ storage, transport: { send: async () => ({ status: 204 }) }, now: () => 1000 });
  assert.equal((await engine.enqueue(base)).duplicate, false);
  assert.equal((await engine.enqueue(base)).duplicate, true);
  assert.equal(storage.entries.size, 1);
  assert.equal((await engine.enqueue({ ...base, tenantId: "tenant-b" })).duplicate, false);
  assert.equal(storage.entries.size, 2);
});

test("sends only claimed records and accepts a successful idempotent response", async () => {
  const storage = memoryStorage();
  const sent = [];
  const engine = createOfflineSyncEngine({ storage, transport: { send: async request => { sent.push(request); return { status: 204 }; } }, now: () => 1000 });
  await engine.enqueue(base);
  const summary = await engine.sync({ tenantId: "tenant-a", subjectId: "student-1", workerId: "worker-1" });
  assert.deepEqual(summary, { claimed: 1, accepted: 1, retry: 0, blocked: 0, conflict: 0, failed: 0, leaseLost: 0 });
  assert.equal(sent[0].tenantId, "tenant-a");
  assert.equal(sent[0].idempotencyKey, "submission-1");
  assert.equal("subjectId" in sent[0], false);
  assert.equal((await engine.list({ tenantId: "tenant-a", subjectId: "student-1" }))[0].status, "accepted");
});

test("isolates synchronization by tenant and user", async () => {
  const storage = memoryStorage();
  let calls = 0;
  const engine = createOfflineSyncEngine({ storage, transport: { send: async () => { calls += 1; return { status: 200 }; } }, now: () => 1000 });
  await engine.enqueue(base);
  await engine.enqueue({ ...base, tenantId: "tenant-b", idempotencyKey: "other" });
  const summary = await engine.sync({ tenantId: "tenant-a", subjectId: "student-2", workerId: "worker-1" });
  assert.equal(summary.claimed, 0);
  assert.equal(calls, 0);
});

test("backs off transient failures and enforces a finite retry budget", async () => {
  const storage = memoryStorage();
  let now = 1000;
  const engine = createOfflineSyncEngine({ storage, transport: { send: async () => { throw new Error("offline"); } }, now: () => now });
  await engine.enqueue(base);
  let summary = await engine.sync({ tenantId: "tenant-a", subjectId: "student-1", workerId: "worker-1" });
  assert.equal(summary.retry, 1);
  let entry = (await engine.list({ tenantId: "tenant-a", subjectId: "student-1" }))[0];
  assert.equal(entry.nextAttemptAt, 2000);
  for (let attempt = 2; attempt <= 8; attempt += 1) {
    now = entry.nextAttemptAt;
    summary = await engine.sync({ tenantId: "tenant-a", subjectId: "student-1", workerId: "worker-1" });
    entry = (await engine.list({ tenantId: "tenant-a", subjectId: "student-1" }))[0];
  }
  assert.equal(entry.status, "failed");
  assert.equal(entry.lastErrorCode, "RETRY_LIMIT_EXCEEDED");
  assert.equal(entry.attempts, 8);
});

test("blocks on authentication errors and does not retry or discard the record", async () => {
  const storage = memoryStorage();
  const engine = createOfflineSyncEngine({ storage, transport: { send: async () => ({ status: 401 }) }, now: () => 1000 });
  await engine.enqueue(base);
  const summary = await engine.sync({ tenantId: "tenant-a", subjectId: "student-1", workerId: "worker-1" });
  assert.equal(summary.blocked, 1);
  const entry = (await engine.list({ tenantId: "tenant-a", subjectId: "student-1" }))[0];
  assert.equal(entry.status, "blocked");
  assert.equal(entry.lastErrorCode, "AUTHORIZATION_REQUIRED");
});

test("preserves conflicts for explicit user/domain resolution", async () => {
  const storage = memoryStorage();
  const engine = createOfflineSyncEngine({ storage, transport: { send: async () => ({ status: 409 }) }, now: () => 1000 });
  await engine.enqueue(base);
  const summary = await engine.sync({ tenantId: "tenant-a", subjectId: "student-1", workerId: "worker-1" });
  assert.equal(summary.conflict, 1);
  assert.equal((await engine.list({ tenantId: "tenant-a", subjectId: "student-1" }))[0].status, "conflict");
});

test("does not claim another worker's unexpired lease", async () => {
  const storage = memoryStorage();
  const engine = createOfflineSyncEngine({ storage, transport: { send: async () => ({ status: 200 }) }, now: () => 1000 });
  await engine.enqueue(base);
  await storage.claim({ scope: "tenant-a::student-1", workerId: "worker-1", now: 1000, leaseMs: 30000, limit: 1 });
  const summary = await engine.sync({ tenantId: "tenant-a", subjectId: "student-1", workerId: "worker-2" });
  assert.equal(summary.claimed, 0);
});

test("rejects malformed sync limits and scopes", async () => {
  const engine = createOfflineSyncEngine({ storage: memoryStorage(), transport: { send: async () => ({ status: 200 }) }, now: () => 1000 });
  await assert.rejects(engine.sync({ tenantId: "tenant-a", subjectId: "student-1", workerId: "worker-1", limit: 51 }), /OFFLINE_SYNC_WORKER_OR_LIMIT_INVALID/);
  await assert.rejects(engine.sync({ tenantId: "../tenant", subjectId: "student-1", workerId: "worker-1" }), /OFFLINE_SYNC_SCOPE_INVALID/);
});
