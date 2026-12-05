import { UlmsAuthenticatedPrincipal } from "../tenancy/tenant.types";

export const TRUSTED_CREDENTIAL_RESOLVER = Symbol("ULMS_TRUSTED_CREDENTIAL_RESOLVER");

/**
 * Adapter boundary for trusted authentication providers.
 * Implementations must verify signature/issuer/audience/expiry, revocation and
 * account status, then resolve current tenant memberships and entitlements.
 */
export interface TrustedCredentialResolver {
  /** True only after a production-capable trusted identity adapter is configured. */
  isConfigured(): boolean;
  resolve(credential: string): Promise<UlmsAuthenticatedPrincipal | null>;
}
