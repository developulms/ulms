import { normalizeCourseProgressSnapshot, resolveCourseProgressConflict } from "./offline-conflict-resolution.mjs";
const DATABASE_NAME = "ulms-offline-sync-v1";
const DATABASE_VERSION = 1;
const STORE_NAME = "pending-mutations";
const MAX_PENDING = 500;
const MAX_PAYLOAD_BYTES = 16 * 1024;
const MAX_ATTEMPTS = 8;
const BASE_RETRY_MS = 2_000;
const MAX_RETRY_MS = 15 * 60 * 1000;
const MAX_LEASE_MS = 60_000;
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
const ALLOWED_MUTATIONS = new Set(["course.progress.record"]);
const FIELDS = new Set(["courseId", "activityId", "progressPercent", "completedAt", "version"]);
export class OfflineSyncError extends Error {
  constructor(message) { super(message); this.name = "OfflineSyncError"; }
}
function identifier(value, maximum = 128) {
  return typeof value === "string" && value.length > 0 && value.length <= maximum &&
    value === value.trim() && /^[A-Za-z0-9][A-Za-z0-9._:-]*$/.test(value);
}
export function createOfflineSyncScope(tenantId, subjectId) {
  if (!identifier(tenantId) ||
      typeof subjectId !== "string" || subjectId.length < 1 || subjectId.length > 192 ||
      subjectId !== subjectId.trim() || !/^[A-Za-z0-9][A-Za-z0-9._:@-]*$/.test(subjectId)) {
    throw new OfflineSyncError("A verified tenant and authenticated subject are required for offline synchronization.");
  }
  return Object.freeze({ tenantId, subjectId, scopeKey: JSON.stringify([tenantId, subjectId]) });
}
function verifyScope(value) {
  if (!value || typeof value !== "object" || Array.isArray(value) ||
      (Object.getPrototypeOf(value) !== Object.prototype && Object.getPrototypeOf(value) !== null)) {
    throw new OfflineSyncError("An immutable tenant and authenticated subject scope is required.");
  }
  const tenant = Object.getOwnPropertyDescriptor(value, "tenantId");
  const subject = Object.getOwnPropertyDescriptor(value, "subjectId");
  if (!tenant || !subject || !Object.prototype.hasOwnProperty.call(tenant, "value") ||
      !Object.prototype.hasOwnProperty.call(subject, "value")) {
    throw new OfflineSyncError("Offline synchronization scope must use own data properties.");
  }
  return createOfflineSyncScope(tenant.value, subject.value);
}
function validatePayload(type, payload) {
  if (!ALLOWED_MUTATIONS.has(type) || !payload || typeof payload !== "object" || Array.isArray(payload) ||
      (Object.getPrototypeOf(payload) !== Object.prototype && Object.getPrototypeOf(payload) !== null)) {
    throw new OfflineSyncError("This offline mutation is not approved for synchronization.");
  }
  const keys = Reflect.ownKeys(payload);
  if (!keys.length || keys.some(key => typeof key !== "string" || !FIELDS.has(key))) {
    throw new OfflineSyncError("Offline mutation contains fields outside the approved contract.");
  }
  const result = Object.create(null);
  for (const key of keys) {
    const descriptor = Object.getOwnPropertyDescriptor(payload, key);
    if (!descriptor || !descriptor.enumerable || !Object.prototype.hasOwnProperty.call(descriptor, "value")) {
      throw new OfflineSyncError("Offline mutations must contain own enumerable data properties.");
    }
    const value = descriptor.value;
    if (key === "progressPercent" && (!Number.isInteger(value) || value < 0 || value > 100)) {
      throw new OfflineSyncError("Progress must be a whole number from 0 to 100.");
    }
    if (key === "completedAt" && value !== null &&
        (typeof value !== "string" || !Number.isFinite(Date.parse(value)) || new Date(value).toISOString() !== value)) {
      throw new OfflineSyncError("Completion timestamps must be canonical UTC timestamps.");
    }
    if (key !== "progressPercent" && key !== "completedAt" && !identifier(value, 192)) {
      throw new OfflineSyncError("Offline mutation identifiers are invalid.");
    }
    result[key] = value;
  }
  if (!identifier(result.courseId, 192) || !identifier(result.activityId, 192) ||
      !identifier(result.version, 192) || !Object.prototype.hasOwnProperty.call(result, "completedAt") ||
      !Number.isInteger(result.progressPercent) ||
      (result.progressPercent === 100) !== (typeof result.completedAt === "string")) {
    throw new OfflineSyncError("Course progress mutations require valid course, activity, version, progress and completion values.");
  }
  const encoded = JSON.stringify(result);
  if (new TextEncoder().encode(encoded).byteLength > MAX_PAYLOAD_BYTES) {
    throw new OfflineSyncError("Offline mutation exceeds the approved payload limit.");
  }
  return JSON.parse(encoded);
}
export function createOfflineMutation(scope, type, payload, now = Date.now(), id = globalThis.crypto?.randomUUID?.()) {
  const verified = verifyScope(scope);
  if (!Number.isSafeInteger(now) || now < 0 || !identifier(id, 64)) {
    throw new OfflineSyncError("A valid mutation timestamp and unique idempotency key are required.");
  }
  return Object.freeze({
    id, tenantId: verified.tenantId, subjectId: verified.subjectId, scopeKey: verified.scopeKey,
    type, payload: validatePayload(type, payload), state: "queued", attempts: 0,
    createdAt: now, updatedAt: now, nextAttemptAt: now, leaseUntil: null, lastErrorCode: null
  });
}
function requestResult(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(new OfflineSyncError("Offline sync storage request failed."));
  });
}
function transactionDone(transaction) {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(new OfflineSyncError("Offline sync storage transaction was aborted."));
    transaction.onerror = () => reject(new OfflineSyncError("Offline sync storage transaction failed."));
  });
}
let databasePromise;
export function openOfflineSyncDatabase(factory = globalThis.indexedDB) {
  if (!factory) return Promise.reject(new OfflineSyncError("IndexedDB is unavailable; no fallback storage is used."));
  if (!databasePromise) databasePromise = new Promise((resolve, reject) => {
    const request = factory.open(DATABASE_NAME, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: "id" });
        store.createIndex("scopeKey", "scopeKey", { unique: false });
        store.createIndex("scopeStateNext", ["scopeKey", "state", "nextAttemptAt"], { unique: false });
        store.createIndex("scopeCreated", ["scopeKey", "createdAt"], { unique: false });
      }
    };
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => { db.close(); databasePromise = undefined; };
      resolve(db);
    };
    request.onerror = () => { databasePromise = undefined; reject(new OfflineSyncError("Could not open offline sync storage.")); };
    request.onblocked = () => { databasePromise = undefined; reject(new OfflineSyncError("Offline sync storage upgrade is blocked by another tab.")); };
  });
  return databasePromise;
}
export async function enqueueOfflineMutation(scope, type, payload) {
  const mutation = createOfflineMutation(scope, type, payload);
  const db = await openOfflineSyncDatabase();
  const transaction = db.transaction(STORE_NAME, "readwrite");
  const store = transaction.objectStore(STORE_NAME);
  const count = await requestResult(store.index("scopeKey").count(mutation.scopeKey));
  if (count >= MAX_PENDING) { transaction.abort(); throw new OfflineSyncError("The offline queue is full; synchronize before adding more changes."); }
  store.add(mutation);
  await transactionDone(transaction);
  return Object.freeze({ id: mutation.id, state: mutation.state, queuedAt: mutation.createdAt });
}
export async function listOfflineMutations(scope) {
  const verified = verifyScope(scope);
  const db = await openOfflineSyncDatabase();
  const transaction = db.transaction(STORE_NAME, "readonly");
  const completed = transactionDone(transaction);
  const rows = await requestResult(transaction.objectStore(STORE_NAME).index("scopeKey").getAll(verified.scopeKey, MAX_PENDING));
  await completed;
  const now = Date.now();
  return rows.filter(row => row.tenantId === verified.tenantId && row.subjectId === verified.subjectId &&
    row.scopeKey === verified.scopeKey && now - row.createdAt <= MAX_AGE_MS)
    .sort((a, b) => a.createdAt - b.createdAt)
    .map(row => Object.freeze({ id: row.id, type: row.type, state: row.state, attempts: row.attempts,
      createdAt: row.createdAt, nextAttemptAt: row.nextAttemptAt, lastErrorCode: row.lastErrorCode,
      conflictDecision: row.conflictDecision ?? null, conflictReason: row.conflictReason ?? null }));
}
export async function listOfflineConflictReviews(scope) {
  const verified = verifyScope(scope);
  const db = await openOfflineSyncDatabase();
  const transaction = db.transaction(STORE_NAME, "readonly");
  const completed = transactionDone(transaction);
  const rows = await requestResult(transaction.objectStore(STORE_NAME).index("scopeKey").getAll(verified.scopeKey, MAX_PENDING));
  await completed;
  return rows.filter(row => row.tenantId === verified.tenantId && row.subjectId === verified.subjectId &&
    row.scopeKey === verified.scopeKey && row.state === "blocked" &&
    row.conflictDecision === "manual-review" && row.conflictSnapshot)
    .sort((a, b) => a.createdAt - b.createdAt)
    .map(row => Object.freeze({ id: row.id, type: row.type, reason: row.conflictReason,
      localSnapshot: Object.freeze({ ...row.payload }), serverSnapshot: normalizeCourseProgressSnapshot(row.conflictSnapshot),
      createdAt: row.createdAt }));
}
export async function resolveOfflineConflictReview(scope, mutationId, action) {
  const verified = verifyScope(scope);
  if (!identifier(mutationId, 64) || (action !== "accept-server" && action !== "retry-local")) {
    throw new OfflineSyncError("A valid conflict review identifier and explicit resolution are required.");
  }
  const db = await openOfflineSyncDatabase();
  const transaction = db.transaction(STORE_NAME, "readwrite");
  const store = transaction.objectStore(STORE_NAME);
  const current = await requestResult(store.get(mutationId));
  if (!current || current.scopeKey !== verified.scopeKey || current.tenantId !== verified.tenantId ||
      current.subjectId !== verified.subjectId || current.state !== "blocked" ||
      current.conflictDecision !== "manual-review" || !current.conflictSnapshot) {
    transaction.abort();
    throw new OfflineSyncError("The conflict is unavailable in this authenticated tenant and subject scope.");
  }
  if (action === "accept-server") {
    store.delete(mutationId);
  } else {
    const nextId = globalThis.crypto.randomUUID();
    const payload = validatePayload(current.type, current.payload);
    store.add({ ...current, id: nextId, payload, state: "queued", attempts: 0,
      updatedAt: Date.now(), nextAttemptAt: Date.now(), leaseToken: null, leaseUntil: null,
      lastErrorCode: null, conflictDecision: null, conflictReason: null, conflictSnapshot: null });
    store.delete(mutationId);
  }
  await transactionDone(transaction);
  return Object.freeze({ resolved: true, action });
}
export async function clearOfflineSyncScope(scope) {
  const verified = verifyScope(scope);
  const db = await openOfflineSyncDatabase();
  const transaction = db.transaction(STORE_NAME, "readwrite");
  const store = transaction.objectStore(STORE_NAME);
  const request = store.index("scopeKey").openKeyCursor(IDBKeyRange.only(verified.scopeKey));
  request.onsuccess = () => { const cursor = request.result; if (cursor) { store.delete(cursor.primaryKey); cursor.continue(); } };
  await transactionDone(transaction);
}
function retryDelay(attempt) { return Math.min(MAX_RETRY_MS, BASE_RETRY_MS * (2 ** Math.min(attempt, 10))); }
async function claimNext(scope, now) {
  const db = await openOfflineSyncDatabase();
  const transaction = db.transaction(STORE_NAME, "readwrite");
  const store = transaction.objectStore(STORE_NAME);
  const rows = await requestResult(store.index("scopeCreated").getAll(IDBKeyRange.bound([scope.scopeKey, 0], [scope.scopeKey, now]), MAX_PENDING));
  const candidate = rows[0];
  if (!candidate || candidate.scopeKey !== scope.scopeKey || candidate.tenantId !== scope.tenantId ||
      candidate.subjectId !== scope.subjectId) {
    await transactionDone(transaction);
    return null;
  }
  if (candidate.state === "blocked") {
    await transactionDone(transaction);
    return null;
  }
  if (now - candidate.createdAt > MAX_AGE_MS || candidate.attempts >= MAX_ATTEMPTS) {
    store.put({ ...candidate, state: "blocked", leaseToken: null, leaseUntil: null,
      updatedAt: now, lastErrorCode: "expired-or-attempt-limit" });
    await transactionDone(transaction);
    return null;
  }
  if (candidate.state === "processing" && candidate.leaseUntil > now) {
    await transactionDone(transaction);
    return null;
  }
  if ((candidate.state !== "queued" && candidate.state !== "retry" && candidate.state !== "processing") ||
      candidate.nextAttemptAt > now) {
    await transactionDone(transaction);
    return null;
  }
  const claimed = { ...candidate, state: "processing", leaseToken: globalThis.crypto.randomUUID(),
    leaseUntil: now + MAX_LEASE_MS, updatedAt: now };
  store.put(claimed);
  await transactionDone(transaction);
  return claimed;
}
async function settle(mutation, state, now, errorCode = null, conflict = null, retryPayload = null) {
  const db = await openOfflineSyncDatabase();
  const transaction = db.transaction(STORE_NAME, "readwrite");
  const store = transaction.objectStore(STORE_NAME);
  const current = await requestResult(store.get(mutation.id));
  let outcome = state;
  if (current && current.scopeKey === mutation.scopeKey && current.tenantId === mutation.tenantId &&
      current.subjectId === mutation.subjectId && current.state === "processing" &&
      current.leaseToken === mutation.leaseToken) {
    if (state === "accepted") store.delete(mutation.id);
    else if (state === "retry" && retryPayload) {
      const attempts = current.attempts + 1;
      if (attempts >= MAX_ATTEMPTS) {
        store.put({ ...current, state: "blocked", attempts, updatedAt: now, leaseToken: null,
          leaseUntil: null, lastErrorCode: "attempt-limit" });
        outcome = "blocked";
      } else {
        const nextId = globalThis.crypto.randomUUID();
        const payload = validatePayload(current.type, retryPayload);
        store.add({ ...current, id: nextId, payload, state: "retry", attempts, updatedAt: now,
          nextAttemptAt: now + retryDelay(current.attempts), leaseToken: null, leaseUntil: null,
          lastErrorCode: "conflict-retry", conflictDecision: null, conflictReason: null, conflictSnapshot: null });
        store.delete(mutation.id);
        outcome = "retry";
      }
    } else {
      const attempts = current.attempts + 1;
      const finalState = state === "retry" && attempts >= MAX_ATTEMPTS ? "blocked" : state;
      outcome = finalState;
      store.put({ ...current, state: finalState, attempts, updatedAt: now,
        nextAttemptAt: finalState === "retry" ? now + retryDelay(current.attempts) : current.nextAttemptAt,
        leaseToken: null, leaseUntil: null, lastErrorCode: finalState === "blocked" ? (errorCode ?? "attempt-limit") : errorCode,
        conflictDecision: conflict?.decision ?? null, conflictReason: conflict?.reason ?? null,
        conflictSnapshot: conflict?.serverSnapshot ?? null });
    }
  } else outcome = "stale";
  await transactionDone(transaction);
  return outcome;
}
export async function drainOfflineQueue(scope, sender, options = {}) {
  const verified = verifyScope(scope);
  if (typeof sender !== "function") throw new OfflineSyncError("An authenticated synchronization adapter is required.");
  const maximum = options.maximum === undefined ? 25 : options.maximum;
  if (!Number.isInteger(maximum) || maximum < 1 || maximum > 100) throw new OfflineSyncError("Sync batch size must be from 1 to 100.");
  const summary = { accepted: 0, retried: 0, blocked: 0, remaining: 0 };
  for (let index = 0; index < maximum; index += 1) {
    const mutation = await claimNext(verified, Date.now());
    if (!mutation) break;
    try {
      const result = await sender(Object.freeze({ idempotencyKey: mutation.id, type: mutation.type,
        payload: mutation.payload, tenantId: verified.tenantId }));
      if (result?.status === "accepted" || result?.status === "duplicate") {
        const outcome = await settle(mutation, "accepted", Date.now());
        if (outcome === "accepted") summary.accepted += 1;
      } else if (result?.status === "conflict" && mutation.type === "course.progress.record" && result.serverSnapshot) {
        try {
          const serverSnapshot = normalizeCourseProgressSnapshot(result.serverSnapshot);
          const decision = resolveCourseProgressConflict({ ...mutation.payload, mutationId: mutation.id }, serverSnapshot);
          if (decision.decision === "converged" || decision.decision === "server-wins") {
            const outcome = await settle(mutation, "accepted", Date.now());
            if (outcome === "accepted") summary.accepted += 1;
          } else if (decision.decision === "retry-local") {
            const outcome = await settle(mutation, "retry", Date.now(), "conflict-retry", null, decision.payload);
            if (outcome === "retry") summary.retried += 1;
            else if (outcome === "blocked") summary.blocked += 1;
          } else {
            const outcome = await settle(mutation, "blocked", Date.now(), "manual-review",
              { decision: decision.decision, reason: decision.reason, serverSnapshot });
            if (outcome === "blocked") summary.blocked += 1;
          }
        } catch {
          const outcome = await settle(mutation, "blocked", Date.now(), "invalid-conflict-snapshot");
          if (outcome === "blocked") summary.blocked += 1;
        }
      } else if (result?.status === "conflict" || result?.status === "rejected") {
        const outcome = await settle(mutation, "blocked", Date.now(), result.status === "conflict" ? "conflict-snapshot-missing" : "rejected");
        if (outcome === "blocked") summary.blocked += 1;
      } else {
        const outcome = await settle(mutation, "retry", Date.now(), "transient");
        if (outcome === "retry") summary.retried += 1;
        else if (outcome === "blocked") summary.blocked += 1;
      }
    } catch {
      const outcome = await settle(mutation, "retry", Date.now(), "transport");
      if (outcome === "retry") summary.retried += 1;
      else if (outcome === "blocked") summary.blocked += 1;
    }
  }
  summary.remaining = (await listOfflineMutations(verified)).length;
  return Object.freeze(summary);
}
export const offlineSyncPolicy = Object.freeze({
  databaseName: DATABASE_NAME, approvedMutations: [...ALLOWED_MUTATIONS],
  maxPendingPerScope: MAX_PENDING, maxPayloadBytes: MAX_PAYLOAD_BYTES,
  maxAttempts: MAX_ATTEMPTS, maxMutationAgeMs: MAX_AGE_MS,
  idempotencyRequired: true, tenantAndSubjectScoped: true
});
