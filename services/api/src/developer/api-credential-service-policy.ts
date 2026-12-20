type ApiCredentialMetadataInput = {
  credentialId: string; tenantId: string; ownerUserId: string; clientId: string;
  secretHash: string; secretSuffix: string; scopes: string[];
  rateLimit: { requests: number; windowSeconds: number };
  issuedAt: string; expiresAt: string; rotatesCredentialId?: string;
};
type ApiCredentialRevocationInput = {
  credentialId: string; revokedBy: string; revokedAt: string; reason: string; auditReference: string;
};
const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,119}$/;
const SCOPE = /^[a-z][a-z0-9]*(?:[._:-][a-z0-9]+){0,7}$/;
const SHA256 = /^[a-f0-9]{64}$/;
const UTC_INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/;
function plain(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}
function instant(value: unknown): value is string {
  if (typeof value !== "string" || !UTC_INSTANT.test(value)) return false;
  const ms = Date.parse(value);
  if (!Number.isFinite(ms)) return false;
  const canonical = new Date(ms).toISOString().replace(".000Z", "Z");
  return canonical === value;
}
function bounded(value: unknown, max = 256): value is string {
  return typeof value === "string" && value.trim().length > 0 &&
    value.length <= max && !/[\u0000-\u001f\u007f]/.test(value);
}
export type ApiCredentialMetadata = Readonly<{
  schemaVersion: 1; credentialId: string; tenantId: string; ownerUserId: string; clientId: string;
  secretHash: string; secretSuffix: string; scopes: readonly string[];
  rateLimit: Readonly<{ requests: number; windowSeconds: number }>;
  issuedAt: string; expiresAt: string; status: "active"; rotatesCredentialId?: string;
}>;
export function createApiCredentialMetadata(input: ApiCredentialMetadataInput): ApiCredentialMetadata {
  if (!plain(input)) throw new TypeError("Credential metadata must be a plain object.");
  const allowed = new Set([
    "credentialId", "tenantId", "ownerUserId", "clientId", "secretHash", "secretSuffix",
    "scopes", "rateLimit", "issuedAt", "expiresAt", "rotatesCredentialId"
  ]);
  if (Object.keys(input).some(key => !allowed.has(key))) {
    throw new TypeError("Credential metadata contains unsupported fields; raw secrets are never accepted.");
  }
  for (const field of ["credentialId", "tenantId", "ownerUserId", "clientId"] as const) {
    if (!bounded(input[field], 120) || !IDENTIFIER.test(input[field])) {
      throw new TypeError(field + " must be a valid identifier.");
    }
  }
  if (input.rotatesCredentialId !== undefined &&
      (!bounded(input.rotatesCredentialId, 120) || !IDENTIFIER.test(input.rotatesCredentialId) ||
       input.rotatesCredentialId === input.credentialId)) {
    throw new TypeError("Rotation must reference a different valid prior credential.");
  }
  if (!SHA256.test(input.secretHash)) throw new TypeError("Secret hash must be a lowercase SHA-256 digest.");
  if (!/^[A-Za-z0-9]{4}$/.test(input.secretSuffix)) throw new TypeError("Secret suffix must contain exactly four alphanumeric characters.");
  if (!Array.isArray(input.scopes) || input.scopes.length < 1 || input.scopes.length > 32 ||
      input.scopes.some(scope => typeof scope !== "string" || !SCOPE.test(scope)) ||
      new Set(input.scopes).size !== input.scopes.length) {
    throw new TypeError("Credential scopes must be 1–32 unique, explicit scope identifiers.");
  }
  if (!plain(input.rateLimit) ||
      !Number.isSafeInteger(input.rateLimit.requests) || input.rateLimit.requests < 1 || input.rateLimit.requests > 100000 ||
      !Number.isSafeInteger(input.rateLimit.windowSeconds) || input.rateLimit.windowSeconds < 1 || input.rateLimit.windowSeconds > 3600) {
    throw new TypeError("Rate limits must be bounded to 1–100000 requests per 1–3600 seconds.");
  }
  if (!instant(input.issuedAt) || !instant(input.expiresAt) ||
      Date.parse(input.expiresAt) <= Date.parse(input.issuedAt) ||
      Date.parse(input.expiresAt) - Date.parse(input.issuedAt) > 366 * 24 * 60 * 60 * 1000) {
    throw new TypeError("Credential expiry must be after issuance and no more than 366 days later.");
  }
  const result: {
    schemaVersion: 1; credentialId: string; tenantId: string; ownerUserId: string; clientId: string;
    secretHash: string; secretSuffix: string; scopes: readonly string[];
    rateLimit: Readonly<{ requests: number; windowSeconds: number }>;
    issuedAt: string; expiresAt: string; status: "active"; rotatesCredentialId?: string;
  } = {
    schemaVersion: 1, credentialId: input.credentialId, tenantId: input.tenantId,
    ownerUserId: input.ownerUserId, clientId: input.clientId, secretHash: input.secretHash,
    secretSuffix: input.secretSuffix, scopes: Object.freeze([...input.scopes]),
    rateLimit: Object.freeze({ requests: input.rateLimit.requests, windowSeconds: input.rateLimit.windowSeconds }),
    issuedAt: input.issuedAt, expiresAt: input.expiresAt, status: "active"
  };
  if (input.rotatesCredentialId !== undefined) result.rotatesCredentialId = input.rotatesCredentialId;
  return Object.freeze(result);
}
export type ApiCredentialRevocation = Readonly<ApiCredentialRevocationInput & { schemaVersion: 1 }>;
export function createApiCredentialRevocation(input: ApiCredentialRevocationInput): ApiCredentialRevocation {
  if (!plain(input)) throw new TypeError("Revocation evidence must be a plain object.");
  const allowed = new Set(["credentialId", "revokedBy", "revokedAt", "reason", "auditReference"]);
  if (Object.keys(input).some(key => !allowed.has(key))) throw new TypeError("Revocation evidence contains unsupported fields.");
  for (const field of ["credentialId", "revokedBy", "auditReference"] as const) {
    if (!bounded(input[field], 120) || !IDENTIFIER.test(input[field])) throw new TypeError(field + " must be a valid identifier.");
  }
  if (!instant(input.revokedAt)) throw new TypeError("Revocation timestamp must be a valid UTC instant.");
  if (!bounded(input.reason, 500)) throw new TypeError("A bounded revocation reason is required.");
  return Object.freeze({ schemaVersion: 1, ...input, reason: input.reason.trim() });
}
