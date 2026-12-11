# OIDC ID-token verification parity — Phase 112

## Finding

The recovered original frontend's OIDC provider verified the ID-token RS256 signature against the issuer's JWKS and validated issuer, audience, authorized party, expiry, issued-at, not-before and nonce claims. The active `auth-client.ts` had retained authorization-code flow, state and PKCE checks but accepted an access-token response without requiring or validating the ID token. This was a security-relevant regression in the authentication migration.

## Changes

- Require `jwks_uri` in OIDC discovery and validate it with the authorization and token endpoints using the existing HTTPS/localhost policy.
- Generate a cryptographically random OIDC nonce and bind it to the short-lived, single-use authorization transaction in session storage.
- Send the nonce in the authorization request.
- Require an ID token in the token response.
- Verify the ID-token RS256 signature using a matching RSA signing key from the discovered JWKS.
- Validate issuer, audience, authorized party for multi-audience tokens, expiry, issued-at, not-before and nonce claims.
- Reject malformed ID-token and JWKS payloads before accepting the access token.
- Preserve the active in-memory access-token lifecycle and do not persist bearer credentials.

## Security boundaries

- The API remains authoritative for access-token signature/claims validation, identity, membership, tenant authorization and permissions.
- Browser-side ID-token verification is defense in depth and does not replace server-side bearer-token verification.
- Unsupported ID-token signing algorithms fail closed; this implementation currently accepts RS256.
- No secrets or tokens are added to persistent browser storage.

## Verification

Require exact-head frontend typecheck, production build/PWA verification, tests, CodeQL, dependency review and repository-governance checks before merge. Dedicated frontend unit-test infrastructure remains a separately tracked recovered-repository parity gap.
