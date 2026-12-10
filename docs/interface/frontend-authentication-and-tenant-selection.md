# Frontend authentication and tenant selection

## Status

The web application now has an OIDC Authorization Code + PKCE client, in-memory access-token handling, Bearer-authenticated API requests, an authenticated session lookup, verified tenant selection, and a logout request to the API revocation endpoint.

This is an integration foundation. It is not a claim that a production identity provider, tenant registry, or MFA policy has been provisioned.

## Identity provider requirements

Configure a public browser client (no client secret) with:

- Authorization Code grant and PKCE using S256.
- Exact redirect URI matching `VITE_OIDC_REDIRECT_URI`.
- Allowed web origin and token-endpoint CORS for the deployed ULMS origin.
- HTTPS issuer and discovery endpoints in production.
- Access tokens signed with RS256 and a unique `kid` in the provider JWKS.
- Access-token `iss` and `aud` matching the API's configured values.
- Access-token `sub`, `jti`, `iat`, `nbf` (where used) and `exp` claims required by the API verifier.
- A provider-authenticated MFA marker and recent `auth_time` when MFA is required by policy.

The browser client does not accept or store a client secret. It does not trust role or permission claims from the browser token. The API resolves current roles, permissions and tenant memberships from its MongoDB identity directory.

## Web environment

Copy `apps/web/.env.example` to the deployment's private build environment and set:

| Variable | Purpose |
| --- | --- |
| `VITE_API_BASE_URL` | API base URL, normally `/api` behind the same-origin reverse proxy. |
| `VITE_OIDC_ISSUER` | Exact OIDC issuer URL; must match discovery metadata. |
| `VITE_OIDC_CLIENT_ID` | Public SPA client identifier. |
| `VITE_OIDC_REDIRECT_URI` | Exact registered callback URL. |
| `VITE_OIDC_SCOPE` | Requested OIDC scopes; defaults to `openid profile email`. |

All `VITE_*` values are public build-time configuration. Never place secrets in them.

## API environment

Configure the API process with:

- `OIDC_ISSUER`: exact issuer URL.
- `OIDC_AUDIENCE`: audience expected in access tokens.
- `OIDC_JWKS_URI`: HTTPS JWKS endpoint.

The API's `OidcCredentialResolver` validates the signed token, issuer, audience, expiry, token ID and revocation status. MongoDB identity membership records must exist in `tenant_memberships` and reference active tenants in `tenant_registry`. The API fails closed when the provider or identity directory is not configured.

## Tenant selection

After authentication, `GET /auth/session` returns the authenticated subject identifier and tenant IDs resolved from active server-side memberships. For a single membership the frontend selects that tenant automatically. For multiple memberships, the user must select one. The browser sends the selection as `X-Tenant-ID`; this is only an untrusted hint. The API independently verifies membership and resolves that tenant's permissions on every request. Never treat this header or the UI selection as authorization.

## Session and logout behavior

Access tokens remain in JavaScript memory only. PKCE state and verifier are short-lived in session storage and are removed before token exchange. A page reload therefore requires a fresh sign-in; persistent token storage and refresh-token handling are intentionally not implemented. Logout calls `POST /auth/logout` to revoke the current token and clears the in-memory token and tenant selection. The identity provider's single sign-out endpoint is not yet integrated.

## Deployment and acceptance checklist

- [ ] Register the exact redirect URI and allowed origin with the identity provider.
- [ ] Confirm provider discovery issuer equals `VITE_OIDC_ISSUER` and API `OIDC_ISSUER`.
- [ ] Confirm API audience matches issued access-token audience.
- [ ] Confirm JWKS URI is HTTPS and serves the matching RS256 signing key.
- [ ] Provision active tenant memberships and tenant registry records.
- [ ] Verify a single-tenant account selects its only membership.
- [ ] Verify a multi-tenant account cannot access protected tenant APIs without selection.
- [ ] Verify a forged or non-member `X-Tenant-ID` is rejected by the API.
- [ ] Verify expired, wrong-audience, wrong-issuer and revoked tokens are rejected.
- [ ] Verify logout revokes the token and subsequent requests fail.
- [ ] Verify no access token, refresh token or client secret is written to local storage, session storage, logs or URLs.
- [ ] Run API integration tests and browser E2E tests against the configured identity provider before production release.

## Explicitly not complete

Refresh-token rotation, silent reauthentication, provider single logout, step-up MFA challenge UX, account recovery, device trust management, tenant invitation/onboarding and full browser E2E acceptance remain separate implementation work. The current client must not be presented as production-ready until the deployment checklist and automated acceptance tests pass.

## Verification record

The frontend typecheck failure in the dependent domain-workspace configuration was corrected in the integration branch. The combined PR must pass the repository's required install, typecheck, build and test workflow before merge. A green documentation or security scan is not a substitute for that CI gate.
