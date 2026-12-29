const DATABASE_NAME = "ulms-offline-v1";
const DATABASE_VERSION = 1;
const STORE_NAME = "approved-records";
const MAX_RECORD_BYTES = 512 * 1024;
const MAX_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const ALLOWED_COLLECTIONS = new Set([
  "course-content",
  "course-outline",
  "academic-calendar",
  "library-metadata"
]);
const SAFE_FIELDS = new Set([
  "_id", "id", "code", "title", "name", "description", "summary", "plainText",
  "moduleCode", "moduleTitle", "resourceType", "materialType", "subjectCodes",
  "startDate", "endDate", "registrationStartDate", "registrationEndDate",
  "examinationStartDate", "examinationEndDate", "academicYearCode", "termCode",
  "termName", "timezone", "language", "version", "updatedAt", "publishedAt",
  "durationMinutes", "format", "status"
]);

export class OfflineCacheError extends Error {
  constructor(message) { super(message); this.name = "OfflineCacheError"; }
}
export function createOfflineScope(tenantId, subjectId) {
  if (typeof tenantId !== "string" || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(tenantId) ||
      typeof subjectId !== "string" || !/^[A-Za-z0-9][A-Za-z0-9._:@-]{0,191}$/.test(subjectId)) {
    throw new OfflineCacheError("A verified tenant and authenticated subject are required for offline storage.");
  }
  return Object.freeze({ tenantId, subjectId, scopeKey: JSON.stringify([tenantId, subjectId]) });
}
function validateCollection(collection) {
  if (typeof collection !== "string" || !ALLOWED_COLLECTIONS.has(collection)) {
    throw new OfflineCacheError("This data category is not approved for offline storage.");
  }
}
function validateKey(key) {
  if (typeof key !== "string" || key.length < 1 || key.length > 256 || key.trim() !== key) {
    throw new OfflineCacheError("A bounded offline record key is required.");
  }
}
function inspectValue(value, depth = 0, seen = new WeakSet()) {
  if (depth > 12) throw new OfflineCacheError("Offline data nesting is too deep.");
  if (value === null || typeof value === "boolean" || typeof value === "number") {
    if (typeof value === "number" && !Number.isFinite(value)) throw new OfflineCacheError("Offline data contains a non-finite number.");
    return;
  }
  if (typeof value === "string") {
    if (value.length > 100_000) throw new OfflineCacheError("Offline data contains an oversized string.");
    if (/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(value) ||
        /(?:\+?\d[\s().-]*){10,}/.test(value)) {
      throw new OfflineCacheError("Contact-like personal data is not approved for offline storage.");
    }
    return;
  }
  if (typeof value !== "object" || seen.has(value)) throw new OfflineCacheError("Offline data must be plain, acyclic JSON-compatible data.");
  seen.add(value);
  if (Array.isArray(value)) {
    let descriptors;
    let keys;
    try {
      if (Object.getPrototypeOf(value) !== Array.prototype) throw new Error("invalid array prototype");
      descriptors = Object.getOwnPropertyDescriptors(value);
      keys = Reflect.ownKeys(descriptors);
    } catch {
      throw new OfflineCacheError("Offline arrays must be plain dense data arrays.");
    }
    if (keys.length !== value.length + 1 || keys.some(key =>
      key !== "length" && (typeof key !== "string" || !/^(0|[1-9]\\d*)$/.test(key) || Number(key) >= value.length)
    )) {
      throw new OfflineCacheError("Offline arrays must not contain custom properties or sparse slots.");
    }
    for (let index = 0; index < value.length; index += 1) {
      const descriptor = descriptors[String(index)];
      if (!descriptor || !descriptor.enumerable || !Object.prototype.hasOwnProperty.call(descriptor, "value")) {
        throw new OfflineCacheError("Offline arrays must contain only own enumerable data values.");
      }
      inspectValue(descriptor.value, depth + 1, seen);
    }
  } else {
    if (Object.getPrototypeOf(value) !== Object.prototype && Object.getPrototypeOf(value) !== null) {
      throw new OfflineCacheError("Offline records must contain plain data objects.");
    }
    for (const key of Reflect.ownKeys(value)) {
      if (typeof key !== "string" || !SAFE_FIELDS.has(key)) throw new OfflineCacheError("This field is not in the approved offline data contract.");
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor || !descriptor.enumerable || !Object.prototype.hasOwnProperty.call(descriptor, "value")) {
        throw new OfflineCacheError("Offline records must contain own enumerable data properties.");
      }
      inspectValue(descriptor.value, depth + 1, seen);
    }
  }
  seen.delete(value);
}
function encode(value) {
  inspectValue(value);
  let serialized;
  try { serialized = JSON.stringify(value); } catch { throw new OfflineCacheError("Offline data could not be serialized."); }
  if (typeof serialized !== "string" || new TextEncoder().encode(serialized).byteLength > MAX_RECORD_BYTES) {
    throw new OfflineCacheError("Offline record exceeds the 512 KiB limit.");
  }
  return serialized;
}
function requestResult(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(new OfflineCacheError("IndexedDB request failed."));
  });
}
function transactionDone(transaction) {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(new OfflineCacheError("Offline storage transaction was aborted."));
    transaction.onerror = () => reject(new OfflineCacheError("Offline storage transaction failed."));
  });
}
let databasePromise;
export function openOfflineDatabase(factory = globalThis.indexedDB) {
  if (!factory) return Promise.reject(new OfflineCacheError("IndexedDB is not available in this browser."));
  if (!databasePromise) {
    databasePromise = new Promise((resolve, reject) => {
      const request = factory.open(DATABASE_NAME, DATABASE_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: "id" });
          store.createIndex("scopeKey", "scopeKey", { unique: false });
          store.createIndex("expiresAt", "expiresAt", { unique: false });
        }
      };
      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => { db.close(); databasePromise = undefined; };
        resolve(db);
      };
      request.onerror = () => { databasePromise = undefined; reject(new OfflineCacheError("Could not open ULMS offline storage.")); };
      request.onblocked = () => { databasePromise = undefined; reject(new OfflineCacheError("ULMS offline storage upgrade is blocked by another tab.")); };
    });
  }
  return databasePromise;
}
export async function putOfflineRecord(scope, collection, key, value, options = {}) {
  const verified = createOfflineScope(scope?.tenantId, scope?.subjectId);
  validateCollection(collection); validateKey(key);
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new OfflineCacheError("Offline records must be plain data objects.");
  const ttlMs = options.ttlMs === undefined ? 24 * 60 * 60 * 1000 : options.ttlMs;
  if (!Number.isSafeInteger(ttlMs) || ttlMs < 1000 || ttlMs > MAX_TTL_MS) {
    throw new OfflineCacheError("Offline expiry must be between one second and seven days.");
  }
  const serialized = encode(value);
  const now = Date.now();
  const record = {
    id: verified.scopeKey + ":" + collection + ":" + key,
    scopeKey: verified.scopeKey, tenantId: verified.tenantId, subjectId: verified.subjectId,
    collection, recordKey: key, payload: serialized, byteLength: new TextEncoder().encode(serialized).byteLength,
    storedAt: now, expiresAt: now + ttlMs
  };
  const db = await openOfflineDatabase();
  const transaction = db.transaction(STORE_NAME, "readwrite");
  transaction.objectStore(STORE_NAME).put(record);
  await transactionDone(transaction);
  return { stored: true, byteLength: record.byteLength, expiresAt: record.expiresAt };
}
export async function getOfflineRecord(scope, collection, key) {
  const verified = createOfflineScope(scope?.tenantId, scope?.subjectId);
  validateCollection(collection); validateKey(key);
  const db = await openOfflineDatabase();
  const transaction = db.transaction(STORE_NAME, "readonly");
  const completed = transactionDone(transaction);
  const record = await requestResult(transaction.objectStore(STORE_NAME).get(verified.scopeKey + ":" + collection + ":" + key));
  await completed;
  if (!record || record.scopeKey !== verified.scopeKey || record.tenantId !== verified.tenantId ||
      record.subjectId !== verified.subjectId || record.collection !== collection || record.recordKey !== key) return null;
  if (!Number.isFinite(record.expiresAt) || record.expiresAt <= Date.now()) {
    await removeOfflineRecord(verified, collection, key);
    return null;
  }
  try { return JSON.parse(record.payload); } catch { await removeOfflineRecord(verified, collection, key); return null; }
}
export async function removeOfflineRecord(scope, collection, key) {
  const verified = createOfflineScope(scope?.tenantId, scope?.subjectId);
  validateCollection(collection); validateKey(key);
  const db = await openOfflineDatabase();
  const transaction = db.transaction(STORE_NAME, "readwrite");
  transaction.objectStore(STORE_NAME).delete(verified.scopeKey + ":" + collection + ":" + key);
  await transactionDone(transaction);
}
export async function clearOfflineScope(scope) {
  const verified = createOfflineScope(scope?.tenantId, scope?.subjectId);
  const db = await openOfflineDatabase();
  const transaction = db.transaction(STORE_NAME, "readwrite");
  const store = transaction.objectStore(STORE_NAME);
  const request = store.index("scopeKey").openKeyCursor(IDBKeyRange.only(verified.scopeKey));
  request.onsuccess = () => {
    const cursor = request.result;
    if (cursor) { store.delete(cursor.primaryKey); cursor.continue(); }
  };
  await transactionDone(transaction);
}
export async function purgeExpiredOfflineRecords() {
  const db = await openOfflineDatabase();
  const transaction = db.transaction(STORE_NAME, "readwrite");
  const store = transaction.objectStore(STORE_NAME);
  const request = store.index("expiresAt").openKeyCursor(IDBKeyRange.upperBound(Date.now()));
  let removed = 0;
  request.onsuccess = () => {
    const cursor = request.result;
    if (cursor) { store.delete(cursor.primaryKey); removed += 1; cursor.continue(); }
  };
  await transactionDone(transaction);
  return removed;
}
export function offlineCachePolicy() {
  return Object.freeze({ databaseName: DATABASE_NAME, version: DATABASE_VERSION,
    approvedCollections: [...ALLOWED_COLLECTIONS], maxRecordBytes: MAX_RECORD_BYTES,
    maxTtlMs: MAX_TTL_MS, userAndTenantScoped: true });
}
