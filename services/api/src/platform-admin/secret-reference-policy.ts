import { types as utilTypes } from "node:util";

const IDENTIFIER = /^[a-z][a-z0-9]*(?:[._:-][a-z0-9]+){0,7}$/;
const SECRET_REFERENCE = /^secret:\/\/[a-zA-Z0-9][a-zA-Z0-9._/-]*$/;
const SECRET_CLASSES = new Set(["api-credential", "signing-key", "encryption-key", "database-credential", "webhook-secret", "oauth-client-secret"]);
const LIFECYCLES = new Set(["active", "rotation-due", "revoked", "disabled"]);
const MAX_ROTATION_DAYS = 365;

type SafeRecord = Record<string, unknown>;

function snapshotRecord(value: unknown, allowedKeys: readonly string[], requiredKeys: readonly string[] = allowedKeys): SafeRecord | null {
  try {
    if (!value || typeof value !== "object" || Array.isArray(value) || utilTypes.isProxy(value)) return null;
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) return null;
    const keys = Reflect.ownKeys(value);
    if (keys.some(key => typeof key !== "string" || !allowedKeys.includes(key)) ||
        requiredKeys.some(key => !keys.includes(key))) return null;
    const result: SafeRecord = Object.create(null) as SafeRecord;
    for (const key of keys as string[]) {
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor || descriptor.enumerable !== true || !Object.prototype.hasOwnProperty.call(descriptor, "value")) return null;
      result[key] = descriptor.value;
    }
    return result;
  } catch {
    return null;
  }
}

function snapshotStringArray(value: unknown, maximum: number): string[] | null {
  try {
    if (!Array.isArray(value) || utilTypes.isProxy(value) || Object.getPrototypeOf(value) !== Array.prototype) return null;
    const lengthDescriptor = Object.getOwnPropertyDescriptor(value, "length");
    const length = lengthDescriptor?.value;
    if (!Number.isSafeInteger(length) || length < 1 || length > maximum) return null;
    const keys = Reflect.ownKeys(value);
    if (keys.length !== length + 1 || keys.some(key => key !== "length" &&
        (typeof key !== "string" || !/^(0|[1-9]\\d*)$/.test(key) || Number(key) >= length))) return null;
    const result: string[] = [];
    for (let index = 0; index < length; index += 1) {
      const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
      if (!descriptor || descriptor.enumerable !== true ||
          !Object.prototype.hasOwnProperty.call(descriptor, "value") ||
          typeof descriptor.value !== "string") return null;
      result.push(descriptor.value);
    }
    return result;
  } catch {
    return null;
  }
}

function timestamp(value: unknown): value is string {
  if (typeof value !== "string" || !Number.isFinite(Date.parse(value))) return false;
  try { return new Date(value).toISOString() === value; } catch { return false; }
}

/**
 * Validates secret metadata only. It never accepts, stores, resolves or returns
 * secret material and does not connect to a vault/provider.
 */
export function defineSecretReferencePolicy(input: unknown) {
  const allowed = [
    "reference", "secretId", "secretClass", "tenantId", "ownerService",
    "allowedConsumers", "lifecycle", "createdAt", "rotatedAt",
    "rotationIntervalDays", "nextRotationAt", "version"
  ] as const;
  const source = snapshotRecord(input, allowed);
  if (!source) throw new TypeError("Secret reference policy must contain only own enumerable data properties.");
  const allowedConsumers = snapshotStringArray(source.allowedConsumers, 32);
  if (typeof source.reference !== "string" || !SECRET_REFERENCE.test(source.reference) ||
      source.reference.includes("..") || source.reference.includes("//..")) {
    throw new TypeError("A canonical secret-store reference is required.");
  }
  if (typeof source.secretId !== "string" || !IDENTIFIER.test(source.secretId) ||
      typeof source.secretClass !== "string" || !SECRET_CLASSES.has(source.secretClass) ||
      typeof source.ownerService !== "string" || !IDENTIFIER.test(source.ownerService)) {
    throw new TypeError("Secret identity, class and owner service must be declared.");
  }
  if (source.tenantId !== null && (typeof source.tenantId !== "string" || !IDENTIFIER.test(source.tenantId))) {
    throw new TypeError("Tenant scope must be an identifier or explicit null for platform scope.");
  }
  if (!allowedConsumers || allowedConsumers.length < 1 ||
      allowedConsumers.some(value => !IDENTIFIER.test(value)) ||
      new Set(allowedConsumers).size !== allowedConsumers.length ||
      !allowedConsumers.includes(source.ownerService)) {
    throw new TypeError("A bounded, unique consumer allowlist including the owner service is required.");
  }
  if (typeof source.lifecycle !== "string" || !LIFECYCLES.has(source.lifecycle) ||
      !timestamp(source.createdAt) || !timestamp(source.rotatedAt) || !timestamp(source.nextRotationAt)) {
    throw new TypeError("Secret lifecycle and canonical timestamps are required.");
  }
  if (!Number.isSafeInteger(source.rotationIntervalDays) ||
      (source.rotationIntervalDays as number) < 1 || (source.rotationIntervalDays as number) > MAX_ROTATION_DAYS) {
    throw new TypeError("Secret rotation interval must be between 1 and 365 days.");
  }
  if (!Number.isSafeInteger(source.version) || (source.version as number) < 1) {
    throw new TypeError("Secret version must be a positive integer.");
  }
  if (Date.parse(source.rotatedAt) < Date.parse(source.createdAt) ||
      Date.parse(source.nextRotationAt) < Date.parse(source.rotatedAt)) {
    throw new TypeError("Secret lifecycle timestamps are not chronologically valid.");
  }

  return Object.freeze({
    schemaVersion: 1,
    reference: source.reference,
    secretId: source.secretId,
    secretClass: source.secretClass,
    scope: Object.freeze({ kind: source.tenantId === null ? "platform" as const : "tenant" as const,
      tenantId: source.tenantId }),
    ownerService: source.ownerService,
    allowedConsumers: Object.freeze([...allowedConsumers]),
    lifecycle: source.lifecycle,
    createdAt: source.createdAt,
    rotatedAt: source.rotatedAt,
    rotationIntervalDays: source.rotationIntervalDays,
    nextRotationAt: source.nextRotationAt,
    version: source.version
  });
}

export function evaluateSecretReferenceAccess(input: unknown) {
  const request = snapshotRecord(input, ["policy", "consumerService", "tenantId", "now"]);
  if (!request) return { allowed: false as const, reason: "INVALID_REQUEST" as const };
  const rawPolicy = snapshotRecord(request.policy, [
    "schemaVersion", "reference", "secretId", "secretClass", "scope", "ownerService",
    "allowedConsumers", "lifecycle", "createdAt", "rotatedAt",
    "rotationIntervalDays", "nextRotationAt", "version"
  ]);
  if (!rawPolicy || rawPolicy.schemaVersion !== 1) {
    return { allowed: false as const, reason: "INVALID_REQUEST" as const };
  }
  const scope = snapshotRecord(rawPolicy.scope, ["kind", "tenantId"]);
  if (!scope || (scope.kind !== "tenant" && scope.kind !== "platform") ||
      (scope.kind === "platform" && scope.tenantId !== null) ||
      (scope.kind === "tenant" && typeof scope.tenantId !== "string")) {
    return { allowed: false as const, reason: "INVALID_REQUEST" as const };
  }
  try {
    const policy = defineSecretReferencePolicy({
      reference: rawPolicy.reference,
      secretId: rawPolicy.secretId,
      secretClass: rawPolicy.secretClass,
      tenantId: scope.tenantId,
      ownerService: rawPolicy.ownerService,
      allowedConsumers: rawPolicy.allowedConsumers,
      lifecycle: rawPolicy.lifecycle,
      createdAt: rawPolicy.createdAt,
      rotatedAt: rawPolicy.rotatedAt,
      rotationIntervalDays: rawPolicy.rotationIntervalDays,
      nextRotationAt: rawPolicy.nextRotationAt,
      version: rawPolicy.version
    });
    if (policy.scope.kind !== scope.kind) return { allowed: false as const, reason: "INVALID_REQUEST" as const };
    if (typeof request.consumerService !== "string" || !IDENTIFIER.test(request.consumerService) ||
        (request.tenantId !== null && (typeof request.tenantId !== "string" || !IDENTIFIER.test(request.tenantId))) ||
        !timestamp(request.now)) {
      return { allowed: false as const, reason: "INVALID_REQUEST" as const };
    }
    if (policy.lifecycle !== "active") return { allowed: false as const, reason: "SECRET_NOT_ACTIVE" as const };
    if (!policy.allowedConsumers.includes(request.consumerService)) {
      return { allowed: false as const, reason: "CONSUMER_NOT_ALLOWED" as const };
    }
    if (policy.scope.kind === "tenant" && policy.scope.tenantId !== request.tenantId) {
      return { allowed: false as const, reason: "TENANT_SCOPE_MISMATCH" as const };
    }
    if (policy.scope.kind === "platform" && request.tenantId !== null) {
      return { allowed: false as const, reason: "PLATFORM_SCOPE_MISMATCH" as const };
    }
    if (Date.parse(request.now) >= Date.parse(policy.nextRotationAt)) {
      return { allowed: false as const, reason: "ROTATION_DUE" as const };
    }
    return { allowed: true as const, reason: "REFERENCE_POLICY_VERIFIED" as const,
      reference: policy.reference, version: policy.version };
  } catch {
    return { allowed: false as const, reason: "INVALID_REQUEST" as const };
  }
}
