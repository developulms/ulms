export type PlatformConfigScope = "platform" | "tenant";
export type JsonConfigValue = null | boolean | number | string | JsonConfigValue[] | { readonly [key: string]: JsonConfigValue };

export interface PlatformConfigRecord {
  readonly key: string;
  readonly scope: PlatformConfigScope;
  readonly value: JsonConfigValue;
  readonly version: number;
}

const KEY_PATTERN = /^[a-z][a-z0-9]*(?:[.-][a-z0-9]+)*$/;
const FORBIDDEN_KEYS = new Set(["__proto__", "prototype", "constructor"]);
const SECRET_KEY_PATTERN = /(^|[._-])(secret|password|passwd|token|private[-_]?key|client[-_]?secret|credential)([._-]|$)/i;
const MAX_DEPTH = 16;
const MAX_NODES = 2000;
const MAX_STRING_LENGTH = 16_384;

function isRecord(value: unknown): value is Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function copyJsonValue(value: unknown, depth: number, budget: { nodes: number }): JsonConfigValue {
  budget.nodes += 1;
  if (budget.nodes > MAX_NODES) throw new Error("Configuration value exceeds the maximum node count.");
  if (depth > MAX_DEPTH) throw new Error("Configuration value exceeds the maximum nesting depth.");

  if (value === null || typeof value === "boolean") return value;
  if (typeof value === "string") {
    if (value.length > MAX_STRING_LENGTH) throw new Error("Configuration string exceeds the maximum length.");
    return value;
  }
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new Error("Configuration numbers must be finite.");
    return value;
  }
  if (Array.isArray(value)) {
    return Object.freeze(value.map(item => copyJsonValue(item, depth + 1, budget)));
  }
  if (!isRecord(value)) throw new Error("Configuration values must contain only JSON-compatible data.");

  const result: Record<string, JsonConfigValue> = Object.create(null);
  for (const [key, child] of Object.entries(value)) {
    if (FORBIDDEN_KEYS.has(key)) throw new Error("Configuration contains a forbidden object key.");
    if (SECRET_KEY_PATTERN.test(key)) throw new Error("Secrets and credentials must use the approved secret manager, not the configuration registry.");
    result[key] = copyJsonValue(child, depth + 1, budget);
  }
  return Object.freeze(result);
}

/** Validate a registry record before persistence; caller must still enforce authorization and tenant scope. */
export function normalizePlatformConfigRecord(input: unknown): PlatformConfigRecord {
  if (!isRecord(input)) throw new Error("Configuration record must be an object.");
  const allowed = new Set(["key", "scope", "value", "version"]);
  for (const property of Object.keys(input)) {
    if (!allowed.has(property)) throw new Error("Unsupported configuration record property: " + property);
  }

  const { key, scope, value, version } = input;
  if (typeof key !== "string" || !KEY_PATTERN.test(key)) {
    throw new Error("Configuration key must be a lowercase namespaced identifier.");
  }
  if (scope !== "platform" && scope !== "tenant") {
    throw new Error("Configuration scope must be platform or tenant.");
  }
  if (!Number.isSafeInteger(version) || (version as number) < 1) {
    throw new Error("Configuration version must be a positive safe integer.");
  }
  if (value === undefined) throw new Error("Configuration value is required.");

  return Object.freeze({
    key,
    scope,
    value: copyJsonValue(value, 0, { nodes: 0 }),
    version: version as number
  });
}
