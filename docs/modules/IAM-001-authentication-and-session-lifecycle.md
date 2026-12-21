# IAM-001 — Authentication and session lifecycle

## Implemented foundation

- Browser OIDC Authorization Code + PKCE using S256; access tokens remain in memory rather than persistent browser storage.
- API bearer-token verification through the configured trusted OIDC resolver, including signature/issuer/audience/JWKS checks and durable token-revocation lookup.
- Authenticated session discovery returns only the verified subject, tenant membership IDs and optional active tenant; it does not expose roles, permissions, raw credentials or token claims.
- Tenant selection is accepted only as a hint and resolved against trusted active membership.
- Authenticated logout revokes the current access token. The MongoDB revocation record and platform audit event are committed in the same replica-set transaction; replayed logout is idempotent and subsequent authentication with the revoked token is rejected.
- Focused unit coverage verifies that logout rejects missing/invalid token identity/expiry and passes a subject-bound revocation request for a valid session.

## Remaining acceptance

1. Configure and verify production identity-provider issuer, audience/client, redirect URIs, CORS and tenant membership provisioning.
2. Implement refresh-token rotation, reuse detection and revocation where the chosen IdP supports the required contract.
3. Enforce server-side idle and absolute session expiry and account-wide session invalidation.
4. Implement secure account recovery and provider single logout.
5. Add step-up MFA and session assurance UX without inferring MFA from a single authentication method.
6. Verify browser login/logout/recovery flows, concurrent sessions and revocation against the production-like IdP and MongoDB replica set.

IAM-001 remains **In progress**. A working PKCE flow and current-token logout are not evidence that the full authentication/session lifecycle is complete.
