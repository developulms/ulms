const STORE_NAMES = new Set(["course-content", "calendar", "reference-data"]);
const FORBIDDEN_KEYS = /(access.?token|refresh.?token|token|password|credential|secret|authorization|cookie|session|student|person|email|phone|address|grade|score|payment|invoice|financial|attendance)/i;
const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
export const DEFAULT_TTL_MS = 24 * 60 * 60 * 1000;
export const MAX_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const MAX_RECORD_BYTES = 256 * 1024;

export function validateOfflineScope(scope) {
  return !!scope && typeof scope === "object" && !Array.isArray(scope) &&
    typeof scope.tenantId === "string" && IDENTIFIER.test(scope.tenantId) &&\n    typeof scope.subjectId === "string" && IDENTIFIER.test(scope.subjectId);
}
export function validateOfflineStoreName(storeName) {
  return typeof storeName === "string" && STORE_NAMES.has(storeName);
}
export function validateOfflineRecordId(recordId) {
  return typeof recordId === "string" && IDENTIFIER.test(recordId);
}
export function normalizeOfflineTtl(ttlMs = DEFAULT_TTL_MS) {
  if (!Number.isSafeInteger(ttlMs) || ttlMs < 60_000 || ttlMs > MAX_TTL_MS) {
    throw new RangeError("Offline record TTL must be between one minute and seven days.");
  }
  return ttlMs;
}
export function serializeOfflineValue(value) {
  const seen = new WeakSet();
  function visit(item, depth) {
    if (depth > 16) throw new TypeError("Offline data exceeds the maximum nesting depth.");
    if (item === null || typeof item === "string" || typeof item === "boolean") return;
    if (typeof item === "number") {
      if (!Number.isFinite(item)) throw new TypeError("Offline data numbers must be finite.");
      return;
    }
    if (typeof item !== "object") throw new TypeError("Offline data must contain only JSON values.");
    if (seen.has(item)) throw new TypeError("Offline data must not contain cycles or repeated object references.");
    seen.add(item);
    if (Array.isArray(item)) {
      if (item.length > 2000) throw new TypeError("Offline arrays exceed the item limit.");
      for (const child of item) visit(child, depth + 1);
      return;
    }
    const prototype = Object.getPrototypeOf(item);
    if (prototype !== Object.prototype && prototype !== null) throw new TypeError("Offline records must use plain objects.");
    const keys = Object.keys(item);
    if (keys.length > 200) throw new TypeError("Offline objects exceed the field limit.");
    for (const key of keys) {
      if (key === "__proto__" || key === "prototype" || key === "constructor" || FORBIDDEN_KEYS.test(key)) {
        throw new TypeError("Offline records cannot contain protected or personal-data fields.");
      }
      visit(item[key], depth + 1);
    }
  }
  visit(value, 0);
  const serialized = JSON.stringify(value);
  if (typeof serialized !== "string" || new TextEncoder().encode(serialized).byteLength > MAX_RECORD_BYTES) {
    throw new RangeError("Offline record exceeds the 256 KiB size limit.");
  }
  return serialized;
}
export function offlineRecordKey(scope, storeName, recordId) {
  if (!validateOfflineScope(scope) || !validateOfflineStoreName(storeName) || !validateOfflineRecordId(recordId)) {
    throw new TypeError("A valid tenant, subject, approved store and record identifier are required.");
  }
  return JSON.stringify([scope.tenantId, scope.subjectId, storeName, recordId]);
}
