# ULMS OIDC access-token validation contract

## Trusted issuer configuration

The API accepts OIDC bearer access tokens only when OIDC_ISSUER, OIDC_AUDIENCE and OIDC_JWKS_URI are configured. Issuer and JWKS endpoints must use HTTPS. Signing keys are retrieved from the configured JWKS endpoint with a bounded request timeout and response size/key-count limits. Redirects are rejected. Only asymmetric RS256 signatures are accepted; token-supplied algorithms and entitlement claims are never trusted.

Tenant membership, roles and permissions are resolved from the server-controlled MongoDB identity directory after cryptographic token validation. A tenant header is only a membership-selection hint.

## Required JWT checks

The resolver verifies:
- RS256 signature using a unique matching signing key identifier.
- Exact configured issuer and audience; multi-audience tokens must identify the API as authorized party.
- A safe-integer iat and exp NumericDate.
- exp strictly later than iat.
- A maximum access-token lifetime of 3,600 seconds.
- Issued-at clock skew and expiration against the configured bounded tolerance.
- If present, nbf must be a safe integer and not in the future beyond tolerance.
- A bounded subject identifier, required bounded jti token identifier, and current server-controlled tenant membership.
- A server-side revocation lookup by jti and subject. Revoked tokens are rejected before tenant membership resolution; revocation-store errors fail closed.

The OIDC resolver does not accept access tokens with missing/fractional timestamps, missing/invalid jti, future issuance, expired validity or a lifetime greater than one hour.

## MFA freshness

MFA is marked verified only when a signed amr claim contains an accepted MFA method and auth_time is a safe integer within the configured recent-authentication window. A malformed, missing or stale auth_time does not grant MFA verification. Sensitive actions must still declare their MFA policy at the authorization boundary.

## JWKS transport

JWKS retrieval uses HTTPS, rejects redirects, limits response size and key count, bounds network timeouts and caches keys for a bounded period. Unknown key IDs trigger one bounded refresh to support legitimate key rotation. Network, parsing, key and signature failures fail closed.

## Token revocation storage

Migration 0008 creates the validated platform_token_revocations collection with a TTL index on expiresAt and a subject/expiry lookup index. MongoTokenRevocationService stores revocation and its platform audit event in one MongoDB transaction; duplicate revocations are idempotent and a jti collision across subjects is rejected. MongoIdentityDirectory checks the revocation store before returning tenant memberships and fails closed if the store is unavailable.

The revocation writer is an internal provider and is not exported from AuthenticationModule or exposed as an HTTP endpoint. It is a foundation for the future authenticated logout/session-management workflow, not a claim that end-user logout or administrator-driven session invalidation is complete.

## Remaining identity lifecycle controls

Token verification is not a complete account/session lifecycle. Production issuer configuration, account provisioning/status management, token revocation/introspection, logout/session invalidation, refresh-token rotation, MFA enrollment/recovery and SAML federation remain separate outstanding deliverables. The jti revocation storage and lookup foundation is implemented, but no public logout/session endpoint, token introspection integration, refresh-token rotation or account-wide session invalidation has been delivered.
