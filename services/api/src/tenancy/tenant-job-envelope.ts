import { ForbiddenException, UnauthorizedException } from "@nestjs/common";
import { types as utilTypes } from "node:util";
import { TenantContextService } from "./tenant-context.service";
import { UlmsAuthenticatedPrincipal } from "./tenant.types";

/**
 * Queue payloads are untrusted until a configured verifier validates their
 * signature, issuer, audience and key status. Never construct this envelope
 * from an arbitrary queue payload and pass it directly to tenant code.
 */
export interface TenantJobEnvelope {
  readonly jobId: string;
  readonly tenantId: string;
  readonly issuedAt: number;
  readonly expiresAt: number;
  readonly principal: UlmsAuthenticatedPrincipal;
  readonly payload: unknown;
  readonly signature: string;
}

/**
 * Implementations must perform cryptographic verification and enforce the
 * configured issuer, audience, key rotation and revocation policy.
 */
export interface TrustedTenantJobEnvelopeVerifier {
  verify(envelope: TenantJobEnvelope): Promise<boolean>;
}

const verifiedEnvelopeBrand: unique symbol = Symbol("ULMS_VERIFIED_TENANT_JOB_ENVELOPE");

export interface VerifiedTenantJobEnvelope extends TenantJobEnvelope {
  readonly [verifiedEnvelopeBrand]: true;
  readonly verifiedAt: number;
}

export interface TenantJobVerificationOptions {
  readonly now?: number;
  readonly maximumLifetimeMs?: number;
  readonly clockSkewMs?: number;
}

function isNonEmptyBoundedString(value: unknown, maxLength: number): value is string {
  return typeof value === "string" && value.length > 0 &&
    value.length <= maxLength && value.trim() === value;
}

const MAX_JOB_JSON_DEPTH = 32;
const MAX_JOB_JSON_NODES = 10_000;
const MAX_JOB_JSON_COLLECTION_SIZE = 1_000;
const MAX_JOB_JSON_STRING_LENGTH = 1_000_000;
// Bound the complete serialized payload, not only each individual value.
// This prevents many individually valid strings from exhausting worker memory.
const MAX_JOB_JSON_BYTES = 1024 * 1024;

interface JsonCloneBudget {
  nodes: number;
  bytes: number;
}

function accountJsonBytes(budget: JsonCloneBudget, value: string): void {
  budget.bytes += Buffer.byteLength(value, "utf8");
  if (budget.bytes > MAX_JOB_JSON_BYTES) {
    throw new UnauthorizedException("The job payload exceeds the 1 MiB serialized size limit.");
  }
}

function cloneAndFreezeJson(
  value: unknown,
  ancestors = new Set<object>(),
  depth = 0,
  budget: JsonCloneBudget = { nodes: 0, bytes: 0 }
): unknown {
  budget.nodes += 1;
  if (budget.nodes > MAX_JOB_JSON_NODES || depth > MAX_JOB_JSON_DEPTH) {
    throw new UnauthorizedException("The job payload exceeds structural limits.");
  }
  if (value === null || typeof value === "boolean") {
    accountJsonBytes(budget, JSON.stringify(value));
    return value;
  }
  if (typeof value === "string") {
    if (value.length > MAX_JOB_JSON_STRING_LENGTH) {
      throw new UnauthorizedException("The job payload contains an oversized string.");
    }
    // JSON escaping can expand a string, so account using its serialized form.
    accountJsonBytes(budget, JSON.stringify(value));
    return value;
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    accountJsonBytes(budget, String(value));
    return value;
  }
  if (typeof value !== "object") {
    throw new UnauthorizedException("The job payload must contain JSON-compatible data.");
  }
  // Detect Proxies before Array.isArray, prototype inspection or reflection;
  // even revoked Proxies can throw from those operations.
  if (utilTypes.isProxy(value)) {
    throw new UnauthorizedException("The job payload must contain ordinary JSON data.");
  }
  if (ancestors.has(value)) throw new UnauthorizedException("The job payload is invalid.");
  ancestors.add(value);

  if (Array.isArray(value)) {
    if (Object.getPrototypeOf(value) !== Array.prototype) {
      throw new UnauthorizedException("The job payload must contain ordinary JSON arrays.");
    }
    if (Reflect.ownKeys(value).length !== value.length + 1) {
      throw new UnauthorizedException("The job payload contains non-JSON array properties.");
    }
    if (value.length > MAX_JOB_JSON_COLLECTION_SIZE) {
      throw new UnauthorizedException("The job payload contains an oversized array.");
    }
    accountJsonBytes(budget, "[");
    const clone: unknown[] = [];
    for (let index = 0; index < value.length; index += 1) {
      if (index > 0) accountJsonBytes(budget, ",");
      const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
      if (!descriptor || descriptor.enumerable !== true || !Object.prototype.hasOwnProperty.call(descriptor, "value")) {
        throw new UnauthorizedException("The job payload contains an invalid array element.");
      }
      clone.push(cloneAndFreezeJson(descriptor.value, ancestors, depth + 1, budget));
    }
    accountJsonBytes(budget, "]");
    ancestors.delete(value);
    return Object.freeze(clone);
  }

  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) {
    throw new UnauthorizedException("The job payload must contain plain JSON data.");
  }
  const keys = Object.keys(value);
  if (Reflect.ownKeys(value).length !== keys.length) {
    throw new UnauthorizedException("The job payload contains non-JSON object properties.");
  }
  if (keys.length > MAX_JOB_JSON_COLLECTION_SIZE) {
    throw new UnauthorizedException("The job payload contains too many object properties.");
  }
  accountJsonBytes(budget, "{");
  const clone: Record<string, unknown> = Object.create(null);
  for (let index = 0; index < keys.length; index += 1) {
    const key = keys[index];
    if (index > 0) accountJsonBytes(budget, ",");
    if (
      key.length > 256 ||
      key === "__proto__" ||
      key === "prototype" ||
      key === "constructor"
    ) {
      throw new UnauthorizedException("The job payload contains a forbidden property.");
    }
    accountJsonBytes(budget, JSON.stringify(key) + ":");
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor || !descriptor.enumerable || !("value" in descriptor)) {
      throw new UnauthorizedException("The job payload contains an invalid property.");
    }
    clone[key] = cloneAndFreezeJson(descriptor.value, ancestors, depth + 1, budget);
  }
  accountJsonBytes(budget, "}");
  ancestors.delete(value);
  return Object.freeze(clone);
}

function validatePrincipal(principal: unknown, tenantId: string): principal is UlmsAuthenticatedPrincipal {
  if (!principal || typeof principal !== "object" || Array.isArray(principal)) return false;
  const candidate = principal as UlmsAuthenticatedPrincipal;
  if (
    !isNonEmptyBoundedString(candidate.subjectId, 128) ||
    !Array.isArray(candidate.tenantIds) ||
    candidate.tenantIds.length === 0 ||
    candidate.tenantIds.length > 100
  ) return false;

  const tenantIds = new Set<string>();
  for (const id of candidate.tenantIds) {
    if (!isNonEmptyBoundedString(id, 128) || tenantIds.has(id)) return false;
    tenantIds.add(id);
  }
  if (!tenantIds.has(tenantId)) return false;

  if (candidate.activeTenantId !== undefined &&
      (!isNonEmptyBoundedString(candidate.activeTenantId, 128) ||
       !tenantIds.has(candidate.activeTenantId))) return false;
  if (candidate.mfaVerified !== undefined && typeof candidate.mfaVerified !== "boolean") return false;

  for (const entitlement of [candidate.roles, candidate.permissions]) {
    if (entitlement === undefined) continue;
    if (!Array.isArray(entitlement) || entitlement.length > 500) return false;
    const seen = new Set<string>();
    for (const value of entitlement) {
      if (!isNonEmptyBoundedString(value, 128) || seen.has(value)) return false;
      seen.add(value);
    }
  }

  if (candidate.attributes !== undefined) {
    const attributes = candidate.attributes;
    if (!attributes || typeof attributes !== "object" || Array.isArray(attributes)) return false;
    const entries = Object.entries(attributes);
    if (entries.length > 100) return false;
    for (const [key, value] of entries) {
      if (
        !key || key.length > 128 ||
        key === "__proto__" || key === "prototype" || key === "constructor" ||
        !(value === null || typeof value === "boolean" ||
          (typeof value === "string" && value.length <= 1024) ||
          (typeof value === "number" && Number.isFinite(value)))
      ) return false;
    }
  }
  return true;
}

/**
 * Validate the envelope shape and authenticate it before granting tenant
 * context. This helper does not implement a signature algorithm: a trusted
 * provider adapter must supply the verifier.
 */
export async function verifyTenantJobEnvelope(
  envelope: TenantJobEnvelope,
  verifier: TrustedTenantJobEnvelopeVerifier,
  options: TenantJobVerificationOptions = {}
): Promise<VerifiedTenantJobEnvelope> {
  const now = options.now ?? Date.now();
  const maximumLifetimeMs = options.maximumLifetimeMs ?? 15 * 60 * 1000;
  const clockSkewMs = options.clockSkewMs ?? 30 * 1000;

  if (
    !Number.isSafeInteger(now) ||
    !Number.isSafeInteger(maximumLifetimeMs) ||
    maximumLifetimeMs <= 0 ||
    !Number.isSafeInteger(clockSkewMs) ||
    clockSkewMs < 0
  ) {
    throw new Error("Invalid tenant job verification configuration.");
  }

  if (!envelope || typeof envelope !== "object" || utilTypes.isProxy(envelope) || Array.isArray(envelope)) {
    throw new UnauthorizedException("The tenant job envelope is invalid or expired.");
  }
  const envelopeSnapshot = cloneAndFreezeJson(envelope) as TenantJobEnvelope;

  if (
    !isNonEmptyBoundedString(envelopeSnapshot.jobId, 128) ||
    !isNonEmptyBoundedString(envelopeSnapshot.tenantId, 128) ||
    !isNonEmptyBoundedString(envelopeSnapshot.signature, 8192) ||
    !Number.isSafeInteger(envelopeSnapshot.issuedAt) ||
    !Number.isSafeInteger(envelopeSnapshot.expiresAt) ||
    envelopeSnapshot.expiresAt <= envelopeSnapshot.issuedAt ||
    envelopeSnapshot.issuedAt > now + clockSkewMs ||
    envelopeSnapshot.expiresAt <= now ||
    envelopeSnapshot.expiresAt - envelopeSnapshot.issuedAt > maximumLifetimeMs
  ) {
    throw new UnauthorizedException("The tenant job envelope is invalid or expired.");
  }

  const principal = envelopeSnapshot.principal;
  if (!validatePrincipal(principal, envelopeSnapshot.tenantId)) {
    throw new ForbiddenException("The job principal is invalid or not authorized for the envelope tenant.");
  }

  // The verifier authenticates the exact bounded immutable envelope
  // snapshot that will later establish tenant context. This includes all
  // envelope metadata, principal entitlements and payload data.
  let authenticated = false;
  try {
    authenticated = await verifier.verify(envelopeSnapshot);
  } catch {
    throw new UnauthorizedException("The tenant job envelope could not be authenticated.");
  }
  if (authenticated !== true) {
    throw new UnauthorizedException("The tenant job envelope could not be authenticated.");
  }

  return Object.freeze({
    ...envelopeSnapshot,
    verifiedAt: now,
    [verifiedEnvelopeBrand]: true as const
  });
}

/**
 * Establish tenant context only after successful envelope authentication.
 * AsyncLocalStorage preserves this scope across awaited work.
 */
export async function runVerifiedTenantJob<T>(
  tenantContext: TenantContextService,
  envelope: TenantJobEnvelope,
  verifier: TrustedTenantJobEnvelopeVerifier,
  callback: (verified: VerifiedTenantJobEnvelope) => T | Promise<T>,
  options: TenantJobVerificationOptions = {}
): Promise<T> {
  const verified = await verifyTenantJobEnvelope(envelope, verifier, options);
  return tenantContext.run(
    {
      tenantId: verified.tenantId,
      subjectId: verified.principal.subjectId,
      principal: verified.principal
    },
    () => callback(verified)
  );
}
