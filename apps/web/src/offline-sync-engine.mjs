const OPERATIONS = new Set([
  "learning-progress.record",
  "discussion-draft.save",
  "assignment-draft.save"
]);
const SAFE_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const MAX_PAYLOAD_BYTES = 128 * 1024;
const MAX_ATTEMPTS = 8;
const MAX_BACKOFF_MS = 60 * 60 * 1000;
const DEFAULT_LEASE_MS = 30_000;

function invalid(code) { throw new TypeError(code); }
function validId(value) { return typeof value === "string" && SAFE_ID.test(value); }
function scopeKey(tenantId, subjectId) {
  if (!validId(tenantId) || !validId(subjectId)) invalid("OFFLINE_SYNC_SCOPE_INVALID");
  return encodeURIComponent(tenantId) + "::" + encodeURIComponent(subjectId);
}
function safePayload(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) invalid("OFFLINE_SYNC_PAYLOAD_INVALID");
  let json;
  try { json = JSON.stringify(value); } catch { invalid("OFFLINE_SYNC_PAYLOAD_INVALID"); }
  if (typeof json !== "string" || new TextEncoder().encode(json).byteLength > MAX_PAYLOAD_BYTES) invalid("OFFLINE_SYNC_PAYLOAD_TOO_LARGE");
  const visit = item => {
    if (!item || typeof item !== "object") return;
    for (const [key, nested] of Object.entries(item)) {
      if (/(password|secret|token|authorization|cookie|session|credential|private.?key|access.?key|refresh.?token)/i.test(key)) {
        invalid("OFFLINE_SYNC_SENSITIVE_FIELD_REJECTED");
      }
      visit(nested);
    }
  };
  visit(value);
  return JSON.parse(json);
}
function retryDelay(attempt) {
  return Math.min(1000 * (2 ** Math.max(0, attempt - 1)), MAX_BACKOFF_MS);
}
function validStatus(status) {
  return ["queued", "sending", "retry", "blocked", "conflict", "failed", "accepted"].includes(status);
}

/**
 * Tenant/user-scoped durable sync queue. The storage adapter must implement atomic claim
 * and lease-owner-checked settlement. Authentication is supplied by the transport at send time;
 * credentials are never accepted or persisted by this module.
 */
export function createOfflineSyncEngine({ storage, transport, now = () => Date.now(), leaseMs = DEFAULT_LEASE_MS }) {
  if (!storage || !["put", "listScope", "claim", "settle"].every(name => typeof storage[name] === "function")) {
    invalid("OFFLINE_SYNC_STORAGE_INVALID");
  }
  if (!transport || typeof transport.send !== "function") invalid("OFFLINE_SYNC_TRANSPORT_INVALID");
  if (!Number.isSafeInteger(leaseMs) || leaseMs < 5_000 || leaseMs > 300_000) invalid("OFFLINE_SYNC_LEASE_INVALID");

  return {
    async enqueue({ tenantId, subjectId, operation, resourceId, idempotencyKey, payload }) {
      const scope = scopeKey(tenantId, subjectId);
      if (!OPERATIONS.has(operation) || !validId(resourceId) || !validId(idempotencyKey)) invalid("OFFLINE_SYNC_OPERATION_INVALID");
      const timestamp = now();
      if (!Number.isSafeInteger(timestamp) || timestamp < 0) invalid("OFFLINE_SYNC_CLOCK_INVALID");
      const key = scope + "::" + encodeURIComponent(idempotencyKey);
      const entry = {
        key, scope, tenantId, subjectId, operation, resourceId, idempotencyKey,
        payload: safePayload(payload), status: "queued", attempts: 0,
        createdAt: timestamp, updatedAt: timestamp, nextAttemptAt: timestamp,
        leaseOwner: null, leaseExpiresAt: 0, lastErrorCode: null
      };
      const stored = await storage.put(entry);
      return { key, status: "queued", createdAt: timestamp, duplicate: stored === false };
    },

    async list({ tenantId, subjectId }) {
      const scope = scopeKey(tenantId, subjectId);
      const entries = await storage.listScope(scope);
      return entries.filter(entry => entry && entry.scope === scope && validStatus(entry.status))
        .map(({ payload, ...entry }) => ({ ...entry, payload: safePayload(payload) }))
        .sort((a, b) => a.createdAt - b.createdAt || a.key.localeCompare(b.key));
    },

    async sync({ tenantId, subjectId, workerId, limit = 10 }) {
      const scope = scopeKey(tenantId, subjectId);
      if (!validId(workerId) || !Number.isSafeInteger(limit) || limit < 1 || limit > 50) invalid("OFFLINE_SYNC_WORKER_OR_LIMIT_INVALID");
      const timestamp = now();
      if (!Number.isSafeInteger(timestamp) || timestamp < 0) invalid("OFFLINE_SYNC_CLOCK_INVALID");
      const claimed = await storage.claim({ scope, workerId, now: timestamp, leaseMs, limit });
      const summary = { claimed: claimed.length, accepted: 0, retry: 0, blocked: 0, conflict: 0, failed: 0, leaseLost: 0 };
      for (const entry of claimed) {
        let outcome;
        try {
          const response = await transport.send({
            tenantId: entry.tenantId,
            operation: entry.operation,
            resourceId: entry.resourceId,
            idempotencyKey: entry.idempotencyKey,
            payload: safePayload(entry.payload)
          });
          const status = response && response.status;
          if (Number.isInteger(status) && status >= 200 && status < 300) outcome = { status: "accepted", lastErrorCode: null };
          else if (status === 409) outcome = { status: "conflict", lastErrorCode: "SERVER_CONFLICT" };
          else if (status === 401 || status === 403) outcome = { status: "blocked", lastErrorCode: "AUTHORIZATION_REQUIRED" };
          else if (status === 408 || status === 425 || status === 429 || (Number.isInteger(status) && status >= 500)) {
            outcome = { status: "retry", lastErrorCode: "TRANSIENT_SERVER_RESPONSE" };
          } else outcome = { status: "failed", lastErrorCode: "PERMANENT_SERVER_REJECTION" };
        } catch {
          outcome = { status: "retry", lastErrorCode: "TRANSPORT_UNAVAILABLE" };
        }
        const attempt = entry.attempts + 1;
        if (outcome.status === "retry" && attempt >= MAX_ATTEMPTS) {
          outcome = { status: "failed", lastErrorCode: "RETRY_LIMIT_EXCEEDED" };
        }
        const completedAt = now();
        if (!Number.isSafeInteger(completedAt) || completedAt < timestamp) invalid("OFFLINE_SYNC_CLOCK_INVALID");
        const patch = {
          status: outcome.status,
          attempts: attempt,
          updatedAt: completedAt,
          nextAttemptAt: outcome.status === "retry" ? completedAt + retryDelay(attempt) : completedAt,
          leaseOwner: null,
          leaseExpiresAt: 0,
          lastErrorCode: outcome.lastErrorCode
        };
        const settled = await storage.settle({ key: entry.key, workerId, patch });
        if (!settled) { summary.leaseLost += 1; continue; }
        if (outcome.status === "accepted") summary.accepted += 1;
        else summary[outcome.status] += 1;
      }
      return Object.freeze(summary);
    }
  };
}

/** IndexedDB-backed queue storage with atomic claim and lease-owner-checked settlement. */
export function createIndexedDbOfflineSyncStorage({
  indexedDBFactory = globalThis.indexedDB,
  databaseName = "ulms-offline-sync-queue"
} = {}) {
  if (!indexedDBFactory || typeof databaseName !== "string" || !databaseName) invalid("OFFLINE_SYNC_INDEXEDDB_UNAVAILABLE");
  let databasePromise;
  const database = () => {
    if (!databasePromise) databasePromise = new Promise((resolve, reject) => {
      const request = indexedDBFactory.open(databaseName, 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains("queue")) {
          const store = db.createObjectStore("queue", { keyPath: "key" });
          store.createIndex("scope", "scope", { unique: false });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error("OFFLINE_SYNC_DATABASE_OPEN_FAILED"));
    });
    return databasePromise;
  };
  const transaction = async (mode, action) => {
    const db = await database();
    return new Promise((resolve, reject) => {
      const tx = db.transaction("queue", mode);
      const store = tx.objectStore("queue");
      let result;
      try { result = action(store); } catch (error) { reject(error); return; }
      tx.oncomplete = () => resolve(result);
      tx.onerror = () => reject(tx.error || new Error("OFFLINE_SYNC_TRANSACTION_FAILED"));
      tx.onabort = () => reject(tx.error || new Error("OFFLINE_SYNC_TRANSACTION_ABORTED"));
    });
  };
  return {
    async put(entry) {
      const db = await database();
      return new Promise((resolve, reject) => {
        const tx = db.transaction("queue", "readwrite");
        const request = tx.objectStore("queue").add(entry);
        let inserted = true;
        request.onerror = event => {
          if (request.error?.name === "ConstraintError") {
            inserted = false;
            event.preventDefault();
            event.stopPropagation();
          }
        };
        tx.oncomplete = () => resolve(inserted);
        tx.onerror = () => reject(tx.error || new Error("OFFLINE_SYNC_WRITE_FAILED"));
        tx.onabort = () => reject(tx.error || new Error("OFFLINE_SYNC_WRITE_ABORTED"));
      });
    },
    async listScope(scope) {
      const db = await database();
      return new Promise((resolve, reject) => {
        const tx = db.transaction("queue", "readonly");
        const request = tx.objectStore("queue").index("scope").getAll(scope);
        request.onsuccess = () => resolve(Array.isArray(request.result) ? request.result : []);
        request.onerror = () => reject(request.error || new Error("OFFLINE_SYNC_READ_FAILED"));
      });
    },
    async claim({ scope, workerId, now, leaseMs, limit }) {
      const db = await database();
      return new Promise((resolve, reject) => {
        const tx = db.transaction("queue", "readwrite");
        const store = tx.objectStore("queue");
        const request = store.index("scope").getAll(scope);
        let claimed = [];
        request.onsuccess = () => {
          const eligible = request.result.filter(entry =>
            (entry.status === "queued" || entry.status === "retry" || (entry.status === "sending" && entry.leaseExpiresAt <= now)) &&
            entry.nextAttemptAt <= now
          ).sort((a, b) => a.createdAt - b.createdAt || a.key.localeCompare(b.key)).slice(0, limit);
          claimed = eligible.map(entry => ({
            ...entry, status: "sending", leaseOwner: workerId, leaseExpiresAt: now + leaseMs
          }));
          for (const entry of claimed) store.put(entry);
        };
        tx.oncomplete = () => resolve(claimed);
        tx.onerror = () => reject(tx.error || new Error("OFFLINE_SYNC_CLAIM_FAILED"));
        tx.onabort = () => reject(tx.error || new Error("OFFLINE_SYNC_CLAIM_ABORTED"));
      });
    },
    async settle({ key, workerId, patch }) {
      const db = await database();
      return new Promise((resolve, reject) => {
        const tx = db.transaction("queue", "readwrite");
        const store = tx.objectStore("queue");
        const request = store.get(key);
        let settled = false;
        request.onsuccess = () => {
          const entry = request.result;
          if (entry && entry.status === "sending" && entry.leaseOwner === workerId) {
            store.put({ ...entry, ...patch });
            settled = true;
          }
        };
        tx.oncomplete = () => resolve(settled);
        tx.onerror = () => reject(tx.error || new Error("OFFLINE_SYNC_SETTLE_FAILED"));
        tx.onabort = () => reject(tx.error || new Error("OFFLINE_SYNC_SETTLE_ABORTED"));
      });
    }
  };
}
