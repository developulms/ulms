import { UlmsAuthenticatedPrincipal } from "../tenancy/tenant.types";

export const TRUSTED_CREDENTIAL_RESOLVER = Symbol("ULMS_TRUSTED_CREDENTIAL_RESOLVER");

/**
 * Adapter boundary for trusted authentication providers.
 * Implementations must verify signature/issuer/audience/expiry/revocation,
 * then resolve current server-controlled tenant memberships and entitlements.
 *
 * tenantHint is an untrusted selection hint only. The directory must prove
 * membership before returning entitlements for that tenant.
 */
export interface TrustedCredentialResolver {
  /** True only after a production-capable trusted identity adapter is configured. */
  isConfigured(): boolean;
  resolve(credential: string, tenantHint?: string): Promise<UlmsAuthenticatedPrincipal | null>;
}
