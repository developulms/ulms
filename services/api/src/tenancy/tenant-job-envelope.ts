import { ForbiddenException, UnauthorizedException } from "@nestjs/common";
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

  if (!Number.isSafeInteger(now) || maximumLifetimeMs <= 0 || clockSkewMs < 0) {
    throw new Error("Invalid tenant job verification configuration.");
  }

  if (
    !envelope ||
    !isNonEmptyBoundedString(envelope.jobId, 128) ||
    !isNonEmptyBoundedString(envelope.tenantId, 128) ||
    !isNonEmptyBoundedString(envelope.signature, 8192) ||
    !Number.isSafeInteger(envelope.issuedAt) ||
    !Number.isSafeInteger(envelope.expiresAt) ||
    envelope.expiresAt <= envelope.issuedAt ||
    envelope.issuedAt > now + clockSkewMs ||
    envelope.expiresAt <= now ||
    envelope.expiresAt - envelope.issuedAt > maximumLifetimeMs
  ) {
    throw new UnauthorizedException("The tenant job envelope is invalid or expired.");
  }

  const principal = envelope.principal;
  if (
    !principal ||
    !isNonEmptyBoundedString(principal.subjectId, 256) ||
    !Array.isArray(principal.tenantIds) ||
    principal.tenantIds.some((id) => !isNonEmptyBoundedString(id, 128)) ||
    !principal.tenantIds.includes(envelope.tenantId)
  ) {
    throw new ForbiddenException("The job principal is not authorized for the envelope tenant.");
  }

  let authenticated = false;
  try {
    authenticated = await verifier.verify(envelope);
  } catch {
    throw new UnauthorizedException("The tenant job envelope could not be authenticated.");
  }
  if (authenticated !== true) {
    throw new UnauthorizedException("The tenant job envelope could not be authenticated.");
  }

  return Object.freeze({
    ...envelope,
    principal: Object.freeze({
      ...principal,
      tenantIds: Object.freeze([...principal.tenantIds])
    }),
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
