const ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const SCOPE = /^[a-z][a-z0-9]*(?:[._:-][a-z0-9]+){0,7}$/;
const SHA256 = /^[a-f0-9]{64}$/;
const MAX_LIFETIME_MS = 365 * 24 * 60 * 60 * 1000;

function record(value: unknown): value is Record<string, any> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}
function exactKeys(value: Record<string, any>, allowed: string[]): boolean {
  return Object.keys(value).every(key => allowed.includes(key));
}
function instant(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(value)) return false;
  const ms = Date.parse(value);
  return Number.isFinite(ms) && new Date(ms).toISOString().replace(/\.000Z$/, "Z") === value.replace(/\.000Z$/, "Z");
}
function scopes(value: unknown, min = 1, max = 50): value is string[] {
  return Array.isArray(value) && value.length >= min && value.length <= max &&
    value.every(scope => typeof scope === "string" && SCOPE.test(scope)) &&
    new Set(value).size === value.length;
}
function invalid(reason: string) {
  return Object.freeze({ allowed: false as const, reason });
}

export interface DeveloperApiCredentialInput {
  readonly credentialId: string;
  readonly tenantId: string;
  readonly developerId: string;
  readonly clientId: string;
  readonly tokenDigest: string;
  readonly scopes: readonly string[];
  readonly allowedApiMajorVersions: readonly number[];
  readonly quota: { readonly requests: number; readonly windowSeconds: number };
  readonly issuedAt: string;
  readonly expiresAt: string;
  readonly status: "active" | "suspended" | "revoked";
  readonly version: number;
  readonly revokedAt?: string;
}

/**
 * Validates tenant-bound API credential metadata. The raw bearer secret is
 * never accepted or returned; only a SHA-256 digest may be stored. This is
 * not a token issuer, digest verifier, persistence layer or atomic limiter.
 */
export function createDeveloperApiCredential(input: unknown) {
  if (!record(input) || !exactKeys(input, [
    "credentialId", "tenantId", "developerId", "clientId", "tokenDigest",
    "scopes", "allowedApiMajorVersions", "quota", "issuedAt", "expiresAt",
    "status", "version", "revokedAt"
  ])) throw new TypeError("Credential metadata must be a plain object with supported fields.");
  for (const key of ["credentialId", "tenantId", "developerId", "clientId"]) {
    if (typeof input[key] !== "string" || !ID.test(input[key])) throw new TypeError(`A valid ${key} is required.`);
  }
  if (typeof input.tokenDigest !== "string" || !SHA256.test(input.tokenDigest)) {
    throw new TypeError("Only a lowercase SHA-256 token digest may be stored.");
  }
  if (!scopes(input.scopes)) throw new TypeError("One to fifty unique, explicit, non-wildcard scopes are required.");
  if (!Array.isArray(input.allowedApiMajorVersions) || input.allowedApiMajorVersions.length < 1 ||
      input.allowedApiMajorVersions.length > 10 ||
      input.allowedApiMajorVersions.some((value: unknown) => !Number.isSafeInteger(value) || Number(value) < 1 || Number(value) > 100) ||
      new Set(input.allowedApiMajorVersions).size !== input.allowedApiMajorVersions.length) {
    throw new TypeError("One to ten unique supported API major versions are required.");
  }
  if (!record(input.quota) || !exactKeys(input.quota, ["requests", "windowSeconds"]) ||
      !Number.isSafeInteger(input.quota.requests) || input.quota.requests < 1 || input.quota.requests > 100_000 ||
      !Number.isSafeInteger(input.quota.windowSeconds) || input.quota.windowSeconds < 1 || input.quota.windowSeconds > 86_400) {
    throw new TypeError("Quota must define bounded positive requests and windowSeconds.");
  }
  if (!instant(input.issuedAt) || !instant(input.expiresAt)) throw new TypeError("Credential timestamps must be valid UTC instants.");
  const issued = Date.parse(input.issuedAt);
  const expires = Date.parse(input.expiresAt);
  if (expires <= issued || expires - issued > MAX_LIFETIME_MS) throw new TypeError("Credential expiry must be after issuance and no more than 365 days later.");
  if (!["active", "suspended", "revoked"].includes(input.status)) throw new TypeError("Credential lifecycle status is invalid.");
  if (!Number.isSafeInteger(input.version) || input.version < 1 || input.version > 1_000_000) throw new TypeError("Credential version must be a positive safe integer.");
  if (input.status === "revoked") {
    if (!instant(input.revokedAt) || Date.parse(input.revokedAt) < issued) throw new TypeError("Revoked credentials require a valid revokedAt timestamp no earlier than issuance.");
  } else if (input.revokedAt !== undefined) throw new TypeError("Only revoked credentials may include revokedAt.");
  return Object.freeze({
    schemaVersion: 1,
    credentialId: input.credentialId,
    tenantId: input.tenantId,
    developerId: input.developerId,
    clientId: input.clientId,
    tokenDigest: input.tokenDigest,
    scopes: Object.freeze([...input.scopes]),
    allowedApiMajorVersions: Object.freeze([...input.allowedApiMajorVersions]),
    quota: Object.freeze({ requests: input.quota.requests, windowSeconds: input.quota.windowSeconds }),
    issuedAt: new Date(input.issuedAt).toISOString(),
    expiresAt: new Date(input.expiresAt).toISOString(),
    status: input.status,
    version: input.version,
    ...(input.revokedAt !== undefined ? { revokedAt: new Date(input.revokedAt).toISOString() } : {})
  });
}

/**
 * Evaluates one already-authenticated API request against trusted tenant,
 * scope, version and rate-limit state. Atomic quota consumption must be
 * implemented by the gateway/store using a conditional write or transaction.
 */
export function evaluateDeveloperApiCredentialUse(credentialInput: unknown, request: unknown) {
  if (!record(credentialInput) || credentialInput.schemaVersion !== 1) throw new TypeError("A validated developer API credential is required.");
  const credential = createDeveloperApiCredential(Object.fromEntries(Object.entries(credentialInput).filter(([key]) => key !== "schemaVersion")));
  if (!record(request) || !exactKeys(request, ["tenantId", "requiredScopes", "apiMajorVersion", "now", "usage"])) {
    throw new TypeError("Credential-use request contains unsupported fields.");
  }
  if (typeof request.tenantId !== "string" || !ID.test(request.tenantId) ||
      !scopes(request.requiredScopes, 1, 20) ||
      !Number.isSafeInteger(request.apiMajorVersion) || request.apiMajorVersion < 1 || request.apiMajorVersion > 100 ||
      !instant(request.now) || !record(request.usage) ||
      !exactKeys(request.usage, ["windowStartedAt", "requestsUsed"]) ||
      !instant(request.usage.windowStartedAt) ||
      !Number.isSafeInteger(request.usage.requestsUsed) || request.usage.requestsUsed < 0 || request.usage.requestsUsed > 100_000) {
    throw new TypeError("Credential-use request, quota window or usage counters are invalid.");
  }
  const now = Date.parse(request.now);
  const issued = Date.parse(credential.issuedAt);
  const expires = Date.parse(credential.expiresAt);
  if (request.tenantId !== credential.tenantId) return invalid("tenant_mismatch");
  if (credential.status !== "active") return invalid("credential_not_active");
  if (now < issued) return invalid("credential_not_yet_valid");
  if (now >= expires) return invalid("credential_expired");
  if (!credential.allowedApiMajorVersions.includes(request.apiMajorVersion)) return invalid("api_version_not_allowed");
  if (request.requiredScopes.some((scope: string) => !credential.scopes.includes(scope))) return invalid("insufficient_scope");
  const windowMs = credential.quota.windowSeconds * 1000;
  const windowStart = Math.floor(now / windowMs) * windowMs;
  const suppliedWindowStart = Date.parse(request.usage.windowStartedAt);
  if (suppliedWindowStart > windowStart) return invalid("quota_window_from_future");
  const requestsUsed = suppliedWindowStart === windowStart ? request.usage.requestsUsed : 0;
  if (requestsUsed >= credential.quota.requests) return invalid("quota_exceeded");
  return Object.freeze({
    allowed: true as const,
    reason: "allowed" as const,
    remainingAfterRequest: credential.quota.requests - requestsUsed - 1,
    windowStartedAt: new Date(windowStart).toISOString(),
    windowResetsAt: new Date(windowStart + windowMs).toISOString()
  });
}

/** Rotation preserves tenant/client ownership, increments version and replaces the digest. */
export function evaluateDeveloperApiCredentialRotation(currentInput: unknown, proposedInput: unknown) {
  if (!record(currentInput) || currentInput.schemaVersion !== 1 ||
      !record(proposedInput) || proposedInput.schemaVersion !== 1) throw new TypeError("Validated current and proposed credentials are required.");
  const current = createDeveloperApiCredential(Object.fromEntries(Object.entries(currentInput).filter(([key]) => key !== "schemaVersion")));
  const proposed = createDeveloperApiCredential(Object.fromEntries(Object.entries(proposedInput).filter(([key]) => key !== "schemaVersion")));
  if (current.status !== "active") return invalid("current_credential_not_active");
  if (proposed.status !== "active") return invalid("replacement_not_active");
  if (current.credentialId !== proposed.credentialId || current.tenantId !== proposed.tenantId ||
      current.developerId !== proposed.developerId || current.clientId !== proposed.clientId) return invalid("credential_ownership_changed");
  if (proposed.version !== current.version + 1) return invalid("credential_version_not_incremented");
  if (proposed.tokenDigest === current.tokenDigest) return invalid("token_digest_not_rotated");
  if (Date.parse(proposed.issuedAt) <= Date.parse(current.issuedAt)) return invalid("rotation_time_not_advanced");
  return Object.freeze({ allowed: true as const, reason: "rotation_valid" as const, credential: proposed });
}
