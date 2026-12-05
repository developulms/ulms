import { UlmsAuthenticatedPrincipal } from "../tenancy/tenant.types";

export const TRUSTED_IDENTITY_DIRECTORY = Symbol("ULMS_TRUSTED_IDENTITY_DIRECTORY");

/**
 * Server-controlled identity and membership lookup.
 * Implementations must never derive roles, permissions or tenant membership
 * from request headers, request bodies or unverified token claims.
 */
export interface TrustedIdentityDirectory {
  isConfigured(): boolean;
  isTokenRevoked(tokenId: string, subjectId: string): Promise<boolean>;
  resolve(
    subjectId: string,
    tenantHint?: string,
    mfaVerified?: boolean
  ): Promise<UlmsAuthenticatedPrincipal | null>;
}
