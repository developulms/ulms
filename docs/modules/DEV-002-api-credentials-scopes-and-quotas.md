# DEV-002 — API credentials, scopes and quotas

**Status:** In progress — policy foundation only  
**Dependencies:** IAM-005, DEV-001  
**Implementation branch:** `feat/dev-002-api-credentials-scopes-quotas-20261222`

## Purpose

Issue and govern tenant-bound credentials for approved ULMS developer API clients. Credentials must have explicit least-privilege scopes, API-version constraints, bounded expiry, revocation/rotation semantics and usage quotas. A tenant credential must never become a platform-administrator credential.

## Delivered in this increment

`services/api/src/developer/developer-api-credential-policy.ts` provides deterministic policy functions:

- Immutable, exact-schema credential metadata bound to tenant, developer and client identities.
- SHA-256 digest-only token metadata; raw bearer secrets and unknown fields are rejected.
- One to fifty unique explicit scopes; wildcard scopes are rejected.
- Explicit supported API major versions and bounded per-credential request/window quotas.
- UTC issuance and expiry validation with a maximum 365-day lifetime.
- Active, suspended and revoked states; revoked records require a valid revocation instant.
- Request-use decisions for tenant match, active lifecycle, issuance/expiry, API major version, required scopes and fixed UTC epoch quota windows.
- Rotation continuity: stable credential/tenant/developer/client identity, next optimistic version and a new token digest.
- Unit tests for valid and hostile/malformed input, scope/tenant/version denials, quota exhaustion/reset, expiry and rotation.

The policy is deliberately fail-closed and returns immutable decisions. It does not accept or return a raw token.

## Explicitly not delivered yet

This policy increment is not a production credential service. The following remain required before DEV-002 acceptance:

1. Cryptographically secure token issuance and one-time secret delivery; store only a keyed digest (prefer a server-held HMAC/pepper where appropriate) and never log secrets.
2. Authentication middleware that verifies presented bearer credentials against the stored digest in constant time and binds the request to the trusted tenant/client context.
3. Tenant-scoped MongoDB credential registry, unique indexes, versioned migrations, optimistic rotation/revocation and transactional audit/outbox.
4. Atomic quota consumption in a shared store using conditional updates or transactions; this pure policy does not prevent concurrent requests from overspending a quota.
5. Authenticated create/list/rotate/suspend/revoke APIs with IAM-005 separation of duties and step-up controls for privileged operations.
6. Scope catalogue mapped to DEV-001 API contracts and permission checks at every route; deny unknown, wildcard and cross-tenant scopes.
7. Secret-provider integration, key rotation/pepper management, expiry cleanup and incident-driven bulk revocation.
8. Developer portal workspace for credential creation, last-used metadata, scope selection, quota visibility, rotation and revocation; reveal newly issued secret only once.
9. Rate-limit telemetry, alerting, usage attribution, abuse controls and accessible responsive browser tests.
10. Replica-set integration, cross-tenant negative HTTP tests, concurrency tests, audit/outbox verification and operational acceptance.

## Security and implementation constraints

- API credentials are tenant-bound in this increment. Platform-level credentials require a separate MAC-governed design and must not be inferred from tenant scopes.
- Credential metadata is not authentication evidence. A caller-supplied digest or boolean must never be treated as proof that a bearer secret was verified.
- Quota decisions must be backed by an atomic shared counter in the eventual gateway. The current policy is a deterministic decision helper only.
- Credentials must not carry broad wildcard access. Scopes are allowlisted by the API contract registry and enforced on every request.
- A credential is not a substitute for an individual user's authorization where the API operation acts on personal or institutional records; delegated subject consent and record-level ABAC remain necessary.
- Audit events should record credential IDs, client/tenant IDs, scope identifiers, lifecycle action, actor, reason and outcome—not raw tokens or token digests.

## Acceptance checklist

- [ ] Token issuance, one-time reveal and digest verification.
- [ ] Durable tenant-scoped credential registry and indexes.
- [ ] Authenticated APIs with IAM-005 controls and audited lifecycle transitions.
- [ ] API contract scope mapping and route-level enforcement.
- [ ] Atomic quota consumption under concurrent load.
- [ ] Rotation/revocation invalidates previous versions immediately.
- [ ] Secret provider, emergency revocation and expiry lifecycle.
- [ ] Developer portal responsive UI and accessible keyboard/screen-reader flow.
- [ ] Replica-set, cross-tenant, concurrency, API and browser tests pass.
- [ ] Runbooks, monitoring, retention and incident-response evidence complete.

## Verification boundary

The unit tests prove the deterministic metadata and decision rules only. They do not prove token issuance/authentication, persistence, atomic rate limiting, HTTP authorization, production secrets, browser UX or full-module acceptance.
