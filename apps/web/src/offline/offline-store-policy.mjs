const STORE_NAMES = new Set(["course-content", "calendar", "reference-data"]);
const FORBIDDEN_KEYS = /(access.?token|refresh.?token|token|password|credential|secret|authorization|cookie|session|student|person|email|phone|address|grade|score|payment|invoice|financial|attendance)/i;
const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
export const DEFAULT_TTL_MS = 24 * 60 * 60 * 1000;
export const MAX_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const MAX_RECORD_BYTES = 256 * 1024;
export const MAX_PAYLOAD_NODES = 5000;

function consumeNode(budget) {
  budget.nodes += 1;
  if (budget.nodes > MAX_PAYLOAD_NODES) throw new RangeError("Offline data exceeds the maximum total node count.");
}
function consumeText(value, budget) {
  const bytes = new TextEncoder().encode(value).byteLength;
  if (bytes > MAX_RECORD_BYTES - budget.textBytes) throw new RangeError("Offline data exceeds the aggregate text size limit.");
  budget.textBytes += bytes;
}

export function snapshotOfflineScope(scope) {
  try {
    if (typeof scope !== "object" || scope === null || Array.isArray(scope)) throw new TypeError();
    const prototype = Object.getPrototypeOf(scope);
    if (prototype !== Object.prototype && prototype !== null) throw new TypeError();
    const keys = Reflect.ownKeys(scope);
    if (keys.length !== 2 || !keys.includes("tenantId") || !keys.includes("subjectId")) throw new TypeError();
    const tenant = Object.getOwnPropertyDescriptor(scope, "tenantId");
    const subject = Object.getOwnPropertyDescriptor(scope, "subjectId");
    if (!tenant || !("value" in tenant) || tenant.enumerable !== true ||
        !subject || !("value" in subject) || subject.enumerable !== true) throw new TypeError();
    if (typeof tenant.value !== "string" || !IDENTIFIER.test(tenant.value) ||
        typeof subject.value !== "string" || !IDENTIFIER.test(subject.value)) throw new TypeError();
    return Object.freeze({ tenantId: tenant.value, subjectId: subject.value });
  } catch {
    throw new TypeError("Offline scope must be a plain data record containing a valid tenant and verified subject.");
  }
}
export function validateOfflineScope(scope) {
  try { snapshotOfflineScope(scope); return true; } catch { return false; }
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
  const budget = { nodes: 0, textBytes: 0 };
  function snapshot(item, depth) {
    consumeNode(budget);
    if (depth > 16) throw new TypeError("Offline data exceeds the maximum nesting depth.");
    if (typeof item === "string") { consumeText(item, budget); return item; }
    if (item === null || typeof item === "boolean") return item;
    if (typeof item === "number") {
      if (!Number.isFinite(item)) throw new TypeError("Offline data numbers must be finite.");
      return item;
    }
    if (typeof item !== "object") throw new TypeError("Offline data must contain only JSON values.");
    if (seen.has(item)) throw new TypeError("Offline data must not contain cycles or repeated object references.");
    seen.add(item);
    try {
      if (Array.isArray(item)) {
        const lengthDescriptor = Object.getOwnPropertyDescriptor(item, "length");
        const length = lengthDescriptor?.value;
        if (!Number.isSafeInteger(length) || length < 0 || length > 2000) throw new TypeError("Offline arrays exceed the item limit.");
        const keys = Reflect.ownKeys(item);
        if (keys.length !== length + 1 || !keys.includes("length")) throw new TypeError("Offline arrays must be dense and contain no extra properties.");
        const result = [];
        for (let index = 0; index < length; index += 1) {
          const descriptor = Object.getOwnPropertyDescriptor(item, String(index));
          if (!descriptor || !("value" in descriptor) || descriptor.enumerable !== true) throw new TypeError("Offline arrays cannot contain holes or accessor properties.");
          result.push(snapshot(descriptor.value, depth + 1));
        }
        return result;
      }
      const prototype = Object.getPrototypeOf(item);
      if (prototype !== Object.prototype && prototype !== null) throw new TypeError("Offline records must use plain objects.");
      const keys = Reflect.ownKeys(item);
      if (keys.length > 200) throw new TypeError("Offline objects exceed the field limit.");
      const result = Object.create(null);
      for (const key of keys) {
        if (typeof key !== "string" || key === "__proto__" || key === "prototype" || key === "constructor" || FORBIDDEN_KEYS.test(key)) {
          throw new TypeError("Offline records cannot contain protected, symbol or personal-data fields.");
        }
        consumeText(key, budget);
        const descriptor = Object.getOwnPropertyDescriptor(item, key);
        if (!descriptor || !("value" in descriptor) || descriptor.enumerable !== true) throw new TypeError("Offline records cannot contain accessors or hidden properties.");
        result[key] = snapshot(descriptor.value, depth + 1);
      }
      return result;
    } catch (error) {
      // Preserve explicit resource-limit failures so callers can distinguish bounded-input rejection from invalid data.
      if (error instanceof TypeError || error instanceof RangeError) throw error;
      throw new TypeError("Offline data must be safely inspectable plain JSON data.");
    }
  }
  const safeValue = snapshot(value, 0);
  const serialized = JSON.stringify(safeValue);
  if (typeof serialized !== "string" || new TextEncoder().encode(serialized).byteLength > MAX_RECORD_BYTES) {
    throw new RangeError("Offline record exceeds the 256 KiB size limit.");
  }
  return serialized;
}
export function offlineRecordKey(scope, storeName, recordId) {
  const safeScope = snapshotOfflineScope(scope);
  if (!validateOfflineStoreName(storeName) || !validateOfflineRecordId(recordId)) {
    throw new TypeError("A valid tenant, subject, approved store and record identifier are required.");
  }
  return JSON.stringify([safeScope.tenantId, safeScope.subjectId, storeName, recordId]);
}

export function isOfflineRecordExpired(expiresAt, now) {
  return !Number.isSafeInteger(expiresAt) || !Number.isSafeInteger(now) || expiresAt <= now;
}
