const ALLOWED_KINDS = new Set([
  "published-course-catalog",
  "published-learning-content",
  "published-academic-calendar"
]);
const MAX_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_PAYLOAD_BYTES = 256 * 1024;
const SAFE_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const SENSITIVE_FIELD = /(password|secret|token|authorization|cookie|session|credential|private.?key|access.?key|refresh.?token)/i;

function validScopeId(value) {
  return typeof value === "string" && SAFE_ID.test(value);
}

function scopeKey(tenantId, subjectId) {
  if (!validScopeId(tenantId) || !validScopeId(subjectId)) {
    throw new TypeError("OFFLINE_SCOPE_INVALID");
  }
  return encodeURIComponent(tenantId) + "::" + encodeURIComponent(subjectId);
}

function recordKey(scope, kind, recordId) {
  if (!ALLOWED_KINDS.has(kind) || !validScopeId(recordId)) {
    throw new TypeError("OFFLINE_RECORD_ID_OR_KIND_INVALID");
  }
  return [scope, kind, recordId].map(encodeURIComponent).join("|");
}

function isValidStoredEntry(entry, timestamp) {
  if (!entry || typeof entry !== "object" || Array.isArray(entry) ||
      !Number.isSafeInteger(timestamp) ||
      !validScopeId(entry.tenantId) || !validScopeId(entry.subjectId) ||
      !ALLOWED_KINDS.has(entry.kind) || !validScopeId(entry.recordId) ||
      !Number.isSafeInteger(entry.createdAt) || entry.createdAt > timestamp ||
      !Number.isSafeInteger(entry.expiresAt) || entry.expiresAt <= timestamp ||
      entry.expiresAt <= entry.createdAt || entry.expiresAt - entry.createdAt > MAX_TTL_MS) {
    return false;
  }
  try {
    const expectedScope = scopeKey(entry.tenantId, entry.subjectId);
    return entry.scope === expectedScope &&
      entry.key === recordKey(expectedScope, entry.kind, entry.recordId) &&
      (assertSafePayload(entry.payload), true);
  } catch {
    return false;
  }
}

function assertSafePayload(payload) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new TypeError("OFFLINE_PAYLOAD_INVALID");
  }
  const json = JSON.stringify(payload);
  if (typeof json !== "string" || new TextEncoder().encode(json).byteLength > MAX_PAYLOAD_BYTES) {
    throw new TypeError("OFFLINE_PAYLOAD_TOO_LARGE");
  }
  const visit = value => {
    if (!value || typeof value !== "object") return;
    for (const [key, nested] of Object.entries(value)) {
      if (SENSITIVE_FIELD.test(key)) throw new TypeError("OFFLINE_SENSITIVE_FIELD_REJECTED");
      visit(nested);
    }
  };
  visit(payload);
  return JSON.parse(json);
}

export function createScopedOfflineCache({ storage, now = () => Date.now() }) {
  if (!storage || !["get", "put", "delete", "deleteScope", "listAll"].every(name => typeof storage[name] === "function")) {
    throw new TypeError("OFFLINE_STORAGE_ADAPTER_INVALID");
  }

  return {
    async put({ tenantId, subjectId, kind, recordId, payload, ttlMs = 60 * 60 * 1000 }) {
      const scope = scopeKey(tenantId, subjectId);
      const key = recordKey(scope, kind, recordId);
      const timestamp = now();
      if (!Number.isSafeInteger(timestamp) || !Number.isSafeInteger(ttlMs) || ttlMs < 1 || ttlMs > MAX_TTL_MS || !Number.isSafeInteger(timestamp + ttlMs)) {
        throw new TypeError("OFFLINE_TTL_INVALID");
      }
      const safePayload = assertSafePayload(payload);
      const entry = { key, scope, tenantId, subjectId, kind, recordId, createdAt: timestamp, expiresAt: timestamp + ttlMs, payload: safePayload };
      await storage.put(entry);
      return { key, expiresAt: entry.expiresAt };
    },

    async get({ tenantId, subjectId, kind, recordId }) {
      const scope = scopeKey(tenantId, subjectId);
      const key = recordKey(scope, kind, recordId);
      const entry = await storage.get(key);
      if (!entry) return null;
      const timestamp = now();
      if (!isValidStoredEntry(entry, timestamp) || entry.scope !== scope ||
          entry.tenantId !== tenantId || entry.subjectId !== subjectId ||
          entry.kind !== kind || entry.recordId !== recordId || entry.key !== key) {
        await storage.delete(key);
        return null;
      }
      return assertSafePayload(entry.payload);
    },

    async clearScope({ tenantId, subjectId }) {
      return storage.deleteScope(scopeKey(tenantId, subjectId));
    },

    async purgeExpired() {
      const timestamp = now();
      const entries = await storage.listAll();
      let removed = 0;
      for (const entry of entries) {
        if (!isValidStoredEntry(entry, timestamp)) {
          if (entry && typeof entry.key === "string") await storage.delete(entry.key);
          removed += 1;
        }
      }
      return removed;
    }
  };
}

export function createIndexedDbOfflineStorage({
  indexedDBFactory = globalThis.indexedDB,
  keyRange = globalThis.IDBKeyRange,
  databaseName = "ulms-approved-offline-cache"
} = {}) {
  if (!indexedDBFactory || !keyRange || typeof databaseName !== "string" || !databaseName) {
    throw new TypeError("OFFLINE_INDEXEDDB_UNAVAILABLE");
  }
  let databasePromise;
  const database = () => {
    if (!databasePromise) databasePromise = new Promise((resolve, reject) => {
      const request = indexedDBFactory.open(databaseName, 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains("entries")) {
          const store = db.createObjectStore("entries", { keyPath: "key" });
          store.createIndex("scope", "scope", { unique: false });
          store.createIndex("expiresAt", "expiresAt", { unique: false });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error("OFFLINE_DATABASE_OPEN_FAILED"));
    });
    return databasePromise;
  };
  const run = async (mode, operation) => {
    const db = await database();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction("entries", mode);
      const store = transaction.objectStore("entries");
      let result;
      try { result = operation(store); }
      catch (error) { reject(error); return; }
      transaction.oncomplete = () => resolve(result?.result);
      transaction.onerror = () => reject(transaction.error || new Error("OFFLINE_DATABASE_TRANSACTION_FAILED"));
      transaction.onabort = () => reject(transaction.error || new Error("OFFLINE_DATABASE_TRANSACTION_ABORTED"));
    });
  };
  return {
    get: key => run("readonly", store => store.get(key)),
    put: entry => run("readwrite", store => store.put(entry)),
    delete: key => run("readwrite", store => store.delete(key)),
    listAll: async () => {
      const result = await run("readonly", store => store.getAll());
      return Array.isArray(result) ? result : [];
    },
    deleteScope: async scope => {
      const db = await database();
      return new Promise((resolve, reject) => {
        const transaction = db.transaction("entries", "readwrite");
        const request = transaction.objectStore("entries").index("scope").openKeyCursor(keyRange.only(scope));
        let removed = 0;
        request.onsuccess = () => {
          const cursor = request.result;
          if (!cursor) return;
          transaction.objectStore("entries").delete(cursor.primaryKey);
          removed += 1;
          cursor.continue();
        };
        transaction.oncomplete = () => resolve(removed);
        transaction.onerror = () => reject(transaction.error || new Error("OFFLINE_SCOPE_PURGE_FAILED"));
        transaction.onabort = () => reject(transaction.error || new Error("OFFLINE_SCOPE_PURGE_ABORTED"));
      });
    }
  };
}


/**
 * Bind cache cleanup to authenticated context lifecycle events.
 * getScope must read the application's trusted, already-verified tenant and subject.
 * This helper never infers identity from URL, local storage or cached records.
 */
export function bindScopedOfflineCacheLifecycle({
  cache,
  getScope,
  eventTarget = globalThis.window,
  onError = () => {}
}) {
  if (!cache || typeof cache.clearScope !== "function" ||
      typeof getScope !== "function" ||
      !eventTarget || typeof eventTarget.addEventListener !== "function" ||
      typeof eventTarget.removeEventListener !== "function" ||
      typeof onError !== "function") {
    throw new TypeError("OFFLINE_LIFECYCLE_BINDING_INVALID");
  }

  const readScope = () => {
    try {
      const value = getScope();
      if (!value || typeof value !== "object" || Array.isArray(value)) return null;
      const scope = { tenantId: value.tenantId, subjectId: value.subjectId };
      scopeKey(scope.tenantId, scope.subjectId);
      return scope;
    } catch (error) {
      onError(error);
      return null;
    }
  };

  let activeScope = readScope();
  let pending = Promise.resolve();
  let disposed = false;

  const enqueueClear = scope => {
    if (!scope) return;
    pending = pending.then(() => cache.clearScope(scope)).catch(error => {
      onError(error);
    });
  };

  const handleTenantChange = () => {
    if (disposed) return;
    const previous = activeScope;
    const next = readScope();
    activeScope = next;
    if (previous && (!next || previous.tenantId !== next.tenantId || previous.subjectId !== next.subjectId)) {
      enqueueClear(previous);
    }
  };

  const handleSessionExpired = () => {
    if (disposed) return;
    const previous = activeScope;
    activeScope = null;
    enqueueClear(previous);
  };

  eventTarget.addEventListener("ulms:tenant-context-changed", handleTenantChange);
  eventTarget.addEventListener("ulms:session-expired", handleSessionExpired);

  return {
    flush: () => pending,
    dispose() {
      if (disposed) return pending;
      disposed = true;
      eventTarget.removeEventListener("ulms:tenant-context-changed", handleTenantChange);
      eventTarget.removeEventListener("ulms:session-expired", handleSessionExpired);
      return pending;
    }
  };
}
