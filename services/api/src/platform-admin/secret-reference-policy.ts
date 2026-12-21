const IDENTIFIER = /^[a-z][a-z0-9]*(?:[._:-][a-z0-9]+){0,7}$/;
const SECRET_REFERENCE = /^secret:\/\/[a-zA-Z0-9][a-zA-Z0-9._/-]*$/;
const SECRET_CLASSES = new Set(["api-credential", "signing-key", "encryption-key", "database-credential", "webhook-secret", "oauth-client-secret"]);
const LIFECYCLES = new Set(["active", "rotation-due", "revoked", "disabled"]);
const MAX_ROTATION_DAYS = 365;

function record(value: unknown): value is Record<string, any> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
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
  if (!record(input)) throw new TypeError("Secret reference policy must be a plain object.");
  const allowed = new Set([
    "reference", "secretId", "secretClass", "tenantId", "ownerService",
    "allowedConsumers", "lifecycle", "createdAt", "rotatedAt",
    "rotationIntervalDays", "nextRotationAt", "version"
  ]);
  if (Object.keys(input).some(key => !allowed.has(key))) {
    throw new TypeError("Secret metadata contains unsupported fields.");
  }
  if (typeof input.reference !== "string" || !SECRET_REFERENCE.test(input.reference) ||
      input.reference.includes("..") || input.reference.includes("//..")) {
    throw new TypeError("A canonical secret-store reference is required.");
  }
  if (!IDENTIFIER.test(input.secretId) || !SECRET_CLASSES.has(input.secretClass) ||
      !IDENTIFIER.test(input.ownerService)) {
    throw new TypeError("Secret identity, class and owner service must be declared.");
  }
  if (input.tenantId !== null && !IDENTIFIER.test(input.tenantId)) {
    throw new TypeError("Tenant scope must be an identifier or explicit null for platform scope.");
  }
  if (!Array.isArray(input.allowedConsumers) || input.allowedConsumers.length < 1 ||
      input.allowedConsumers.length > 32 ||
      input.allowedConsumers.some((value: unknown) => typeof value !== "string" || !IDENTIFIER.test(value)) ||
      new Set(input.allowedConsumers).size !== input.allowedConsumers.length ||
      input.allowedConsumers.includes(input.ownerService) === false) {
    throw new TypeError("A bounded, unique consumer allowlist including the owner service is required.");
  }
  if (!LIFECYCLES.has(input.lifecycle) || !timestamp(input.createdAt) ||
      !timestamp(input.rotatedAt) || !timestamp(input.nextRotationAt)) {
    throw new TypeError("Secret lifecycle and canonical timestamps are required.");
  }
  if (!Number.isSafeInteger(input.rotationIntervalDays) ||
      input.rotationIntervalDays < 1 || input.rotationIntervalDays > MAX_ROTATION_DAYS) {
    throw new TypeError("Secret rotation interval must be between 1 and 365 days.");
  }
  if (!Number.isSafeInteger(input.version) || input.version < 1) {
    throw new TypeError("Secret version must be a positive integer.");
  }
  if (Date.parse(input.rotatedAt) < Date.parse(input.createdAt) ||
      Date.parse(input.nextRotationAt) < Date.parse(input.rotatedAt)) {
    throw new TypeError("Secret lifecycle timestamps are not chronologically valid.");
  }

  return Object.freeze({
    schemaVersion: 1,
    reference: input.reference,
    secretId: input.secretId,
    secretClass: input.secretClass,
    scope: Object.freeze({ kind: input.tenantId === null ? "platform" as const : "tenant" as const,
      tenantId: input.tenantId }),
    ownerService: input.ownerService,
    allowedConsumers: Object.freeze([...input.allowedConsumers]),
    lifecycle: input.lifecycle,
    createdAt: input.createdAt,
    rotatedAt: input.rotatedAt,
    rotationIntervalDays: input.rotationIntervalDays,
    nextRotationAt: input.nextRotationAt,
    version: input.version
  });
}

export function evaluateSecretReferenceAccess(input: unknown) {
  if (!record(input) || !record(input.policy) ||
      !IDENTIFIER.test(input.consumerService) ||
      (input.tenantId !== null && !IDENTIFIER.test(input.tenantId)) ||
      !timestamp(input.now)) {
    return { allowed: false as const, reason: "INVALID_REQUEST" as const };
  }
  const policy = input.policy;
  if (policy.lifecycle !== "active") return { allowed: false as const, reason: "SECRET_NOT_ACTIVE" as const };
  if (!Array.isArray(policy.allowedConsumers) ||
      !policy.allowedConsumers.includes(input.consumerService)) {
    return { allowed: false as const, reason: "CONSUMER_NOT_ALLOWED" as const };
  }
  if (policy.scope?.kind === "tenant" && policy.scope.tenantId !== input.tenantId) {
    return { allowed: false as const, reason: "TENANT_SCOPE_MISMATCH" as const };
  }
  if (policy.scope?.kind === "platform" && input.tenantId !== null) {
    return { allowed: false as const, reason: "PLATFORM_SCOPE_MISMATCH" as const };
  }
  if (Date.parse(input.now) >= Date.parse(policy.nextRotationAt)) {
    return { allowed: false as const, reason: "ROTATION_DUE" as const };
  }
  return { allowed: true as const, reason: "REFERENCE_POLICY_VERIFIED" as const,
    reference: policy.reference, version: policy.version };
}
