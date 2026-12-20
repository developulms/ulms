# DEV-001 — Developer API gateway and contracts

## Implemented increment

Adds a reusable API contract policy for stable contract identifiers, semantic versions, explicit HTTP methods and versioned route prefixes, unique required authorization scopes, bounded rate limits, request/response schema references and lifecycle deprecation/sunset chronology.

The route's `/api/v{major}` prefix must match the contract's semantic-version major. Every contract declares at least one authorization scope and a bounded rate budget. Mutating methods explicitly require idempotency. Deprecated and sunset contracts carry valid UTC timestamps, with sunset strictly later than deprecation. Returned metadata and nested collections are immutable.

## Security boundary

This policy describes and validates a contract; it does not authenticate callers, issue credentials, authorize scopes at runtime, enforce rate limits, route HTTP requests or publish OpenAPI documents. Secrets and API credentials are deliberately excluded from contract metadata.

## Acceptance still outstanding

- Mount versioned REST routes through the API gateway and publish generated OpenAPI specifications.
- Integrate IAM-003 principal resolution and DEV-002 scoped credentials, revocation and rotation.
- Enforce scopes, tenant/record authorization, quotas and rate limits at runtime.
- Add request/response schema compilation, compatibility checks and deprecation notification.
- Add tenant-scoped MongoDB contract registry, audit/outbox and privileged publishing workflow where persistence is required.
- Add authenticated HTTP tests, abuse/rate-limit tests, contract compatibility tests and replica-set acceptance.
- Deliver developer portal, API explorer, usage analytics and MAD operational visibility.

DEV-001 remains **In progress**, not complete. This increment is a pure metadata policy and test foundation.
