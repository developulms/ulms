const DATABASE = "ulms-offline-data";
const VERSION = 1;
const STORE = "records";
const MAX_RECORD_BYTES = 256 * 1024;
const MAX_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const CATEGORIES = new Set(["published-course-material", "public-notice"]);
const FORBIDDEN_KEYS = /(?:access.?token|refresh.?token|id.?token|password|secret|credential|authorization|grade|mark|student.?record|transcript|assessment|submission|payment|financial|medical|health|email|phone|date.?of.?birth|address|session)/i;

function validatePart(value, label) {
  if (typeof value !== "string" || value.length < 1 || value.length > 256 ||
      value.trim() !== value || /[\u0000-\u001f\u007f]/.test(value)) {
    throw new TypeError("A valid " + label + " is required for offline data isolation.");
  }
  return value;
}

function identityScope(identity) {
  if (!identity || typeof identity !== "object" || Array.isArray(identity) ||
      (Object.getPrototypeOf(identity) !== Object.prototype && Object.getPrototypeOf(identity) !== null)) {
    throw new TypeError("An authenticated tenant and subject identity is required.");
  }
  const keys = Reflect.ownKeys(identity);
  if (keys.length !== 2 || !keys.includes("tenantId") || !keys.includes("subjectId")) {
    throw new TypeError("Offline identity must contain only tenant and subject data properties.");
  }
  const tenantDescriptor = Object.getOwnPropertyDescriptor(identity, "tenantId");
  const subjectDescriptor = Object.getOwnPropertyDescriptor(identity, "subjectId");
  if (!tenantDescriptor || !tenantDescriptor.enumerable ||
      !Object.prototype.hasOwnProperty.call(tenantDescriptor, "value") ||
      !subjectDescriptor || !subjectDescriptor.enumerable ||
      !Object.prototype.hasOwnProperty.call(subjectDescriptor, "value")) {
    throw new TypeError("Offline identity must contain own enumerable data properties only.");
  }
  const tenantId = validatePart(tenantDescriptor.value, "tenant identifier");
  const subjectId = validatePart(subjectDescriptor.value, "subject identifier");
  return Object.freeze({
    tenantId,
    subjectId,
    scope: tenantId + "\u0000" + subjectId
  });
}

function validatePayload(payload) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload) ||
      (Object.getPrototypeOf(payload) !== Object.prototype && Object.getPrototypeOf(payload) !== null)) {
    throw new TypeError("Offline data must be a plain, non-sensitive JSON object.");
  }
  const seen = new WeakSet();
  function inspect(value, depth) {
    if (depth > 20) throw new TypeError("Offline data nesting is too deep.");
    if (value === null || typeof value === "string" || typeof value === "boolean") return;
    if (typeof value === "number") {
      if (!Number.isFinite(value)) throw new TypeError("Offline data contains a non-finite number.");
      return;
    }
    if (typeof value !== "object" || seen.has(value)) {
      throw new TypeError("Offline data must not contain functions, cycles or unsupported values.");
    }
    seen.add(value);
    if (Array.isArray(value)) {
      if (Object.getPrototypeOf(value) !== Array.prototype || Reflect.ownKeys(value).length !== value.length + 1) {
        throw new TypeError("Offline data arrays must be dense standard arrays.");
      }
      for (const item of value) inspect(item, depth + 1);
      return;
    }
    if (Object.getPrototypeOf(value) !== Object.prototype && Object.getPrototypeOf(value) !== null) {
      throw new TypeError("Offline data must use plain JSON objects.");
    }
    for (const key of Reflect.ownKeys(value)) {
      if (typeof key !== "string" || FORBIDDEN_KEYS.test(key)) {
        throw new TypeError("Offline data contains a prohibited field.");
      }
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor || !descriptor.enumerable || !Object.prototype.hasOwnProperty.call(descriptor, "value")) {
        throw new TypeError("Offline data must contain own enumerable data properties only.");
      }
      inspect(descriptor.value, depth + 1);
    }
    seen.delete(value);
  }
  inspect(payload, 0);
  const serialized = JSON.stringify(payload);
  if (new TextEncoder().encode(serialized).byteLength > MAX_RECORD_BYTES) {
    throw new RangeError("Offline data exceeds the 256 KiB per-record limit.");
  }
  return JSON.parse(serialized);
}

function requestResult(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("IndexedDB request failed."));
  });
}

function transactionDone(transaction) {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error || new Error("IndexedDB transaction aborted."));
    transaction.onerror = () => reject(transaction.error || new Error("IndexedDB transaction failed."));
  });
}

function openDatabase(factory) {
  if (!factory || typeof factory.open !== "function") {
    return Promise.reject(new Error("IndexedDB is unavailable; offline data is not persisted."));
  }
  return new Promise((resolve, reject) => {
    const request = factory.open(DATABASE, VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(STORE)) {
        const store = database.createObjectStore(STORE, { keyPath: "id" });
        store.createIndex("scope", "scope", { unique: false });
        store.createIndex("expiresAt", "expiresAt", { unique: false });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("Unable to open the offline data database."));
    request.onblocked = () => reject(new Error("The offline data database upgrade is blocked by another tab."));
  });
}

function normalizeCategory(category) {
  if (!CATEGORIES.has(category)) throw new TypeError("This data category is not approved for offline persistence.");
  return category;
}

function recordId(scope, category, key) {
  return scope + "\u0000" + category + "\u0000" + validatePart(key, "offline record key");
}

export function createOfflineDataStore(identity, options = {}) {
  const identitySnapshot = identityScope(identity);
  const scope = identitySnapshot.scope;
  const factory = options.indexedDB ?? globalThis.indexedDB;
  const now = options.now ?? (() => Date.now());
  let databasePromise;
  function database() {
    if (!databasePromise) databasePromise = openDatabase(factory);
    return databasePromise;
  }
  async function put(category, key, payload, ttlMs = 7 * 24 * 60 * 60 * 1000) {
    category = normalizeCategory(category);
    const safeKey = validatePart(key, "offline record key");
    if (!Number.isSafeInteger(ttlMs) || ttlMs < 1000 || ttlMs > MAX_TTL_MS) {
      throw new RangeError("Offline record expiry must be between one second and thirty days.");
    }
    const safePayload = validatePayload(payload);
    const createdAt = now();
    const expiresAt = createdAt + ttlMs;
    const db = await database();
    const transaction = db.transaction(STORE, "readwrite");
    const completion = transactionDone(transaction);
    transaction.objectStore(STORE).put({
      id: recordId(scope, category, safeKey), scope, tenantId: identitySnapshot.tenantId,
      subjectId: identitySnapshot.subjectId, category, key: safeKey, payload: safePayload, createdAt, expiresAt
    });
    await completion;
    return { category, key: safeKey, createdAt, expiresAt };
  }
  async function get(category, key) {
    category = normalizeCategory(category);
    const id = recordId(scope, category, key);
    const db = await database();
    const transaction = db.transaction(STORE, "readonly");
    const completion = transactionDone(transaction);
    const row = await requestResult(transaction.objectStore(STORE).get(id));
    await completion;
    if (!row) return null;
    if (row.expiresAt <= now()) {
      await remove(category, key);
      return null;
    }
    return { category: row.category, key: row.key, payload: row.payload, createdAt: row.createdAt, expiresAt: row.expiresAt };
  }
  async function list(category) {
    category = normalizeCategory(category);
    const db = await database();
    const transaction = db.transaction(STORE, "readwrite");
    const completion = transactionDone(transaction);
    const store = transaction.objectStore(STORE);
    const rows = await requestResult(store.index("scope").getAll(scope));
    const valid = [];
    for (const row of rows) {
      if (row.expiresAt <= now()) store.delete(row.id);
      else if (row.category === category) valid.push({
        category: row.category, key: row.key, payload: row.payload,
        createdAt: row.createdAt, expiresAt: row.expiresAt
      });
    }
    await completion;
    return valid.sort((a, b) => b.createdAt - a.createdAt);
  }
  async function remove(category, key) {
    category = normalizeCategory(category);
    const db = await database();
    const transaction = db.transaction(STORE, "readwrite");
    const completion = transactionDone(transaction);
    transaction.objectStore(STORE).delete(recordId(scope, category, key));
    await completion;
  }
  async function clear(category) {
    if (category !== undefined) category = normalizeCategory(category);
    const db = await database();
    const transaction = db.transaction(STORE, "readwrite");
    const completion = transactionDone(transaction);
    const store = transaction.objectStore(STORE);
    const rows = await requestResult(store.index("scope").getAll(scope));
    for (const row of rows) if (category === undefined || row.category === category) store.delete(row.id);
    await completion;
    return rows.filter(row => category === undefined || row.category === category).length;
  }
  async function close() {
    if (databasePromise) (await databasePromise).close();
    databasePromise = undefined;
  }
  return Object.freeze({ put, get, list, remove, clear, close });
}

export const offlineDataPolicy = Object.freeze({
  categories: Object.freeze([...CATEGORIES]),
  maxRecordBytes: MAX_RECORD_BYTES,
  maxTtlMs: MAX_TTL_MS
});
