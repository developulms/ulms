# INT-001 — Provider adapter framework

**Status:** In progress — contract foundation only; no provider connector is production accepted.

## Scope

INT-001 establishes versioned, replaceable provider adapter contracts so external identity, student information, learning tools, payment, messaging, hosting and other providers do not leak vendor-specific assumptions into ULMS domain modules.

## Implemented foundation

- Immutable versioned adapter descriptors with stable identifiers and semantic versions.
- Canonical HTTPS endpoint validation; credentials in URLs, query strings and fragments are rejected.
- Explicit authentication mode and secret-store reference; inline credential material is not accepted.
- Explicit capability declarations and mandatory tenant-scoped isolation.
- Mutation idempotency requirements and bounded retry/backoff policy.
- Focused tests for malformed contracts, unsafe endpoints, secret handling, tenant boundaries and retry policy.

## Not yet implemented / acceptance gaps

- Runtime adapter registry, lifecycle and tenant-specific enablement.
- Concrete provider connectors and provider-specific protocol implementations.
- OAuth authorization/token exchange, key rotation and mTLS integration with approved secret stores.
- Provider health checks, circuit breakers, quotas, timeout budgets and operational telemetry.
- Durable delivery/reconciliation integration with the transactional outbox and webhook intake.
- MAC administration, approval/audit workflow and MAD health visibility.
- Contract fixtures and conformance tests for 1EdTech Edu-API, LTI 1.3/Advantage, OneRoster 1.2, QTI 3, Caliper and provider-specific APIs.
- Real replica-set, tenant-isolation and end-to-end integration acceptance.

## Security boundaries

This descriptor is metadata, not an authorization grant. It never contains a credential value and does not itself permit network access. Runtime connectors must resolve secret references through approved secret management, bind every operation to trusted tenant context, enforce least privilege, redact sensitive payloads and use idempotency for mutations. Provider callbacks must be independently authenticated and replay-protected.

## Acceptance gate

INT-001 cannot be marked complete until concrete provider adapters are replaceable without domain rewrites, tenant-scoped credentials and policy are enforced, failure/retry behavior is tested, audit/outbox evidence is durable, and supported-provider conformance and operational tests pass.
