# MAC-004 — Integration and infrastructure administration

**Status:** In progress — policy foundation only; no provider control plane or infrastructure connector is production accepted.

## Scope

MAC-004 gives authorized platform operators a governed administration surface for integration providers and infrastructure services. It complements INT-001 (provider adapter contract), INT-002 (webhook verification), INT-003 (durable events), INT-004 (payment orchestration), INT-005 (hosting orchestration), IAM-005 (privileged access), IAM-007 (audit) and MAD health visibility.

## Implemented foundation

- Immutable provider registration metadata with stable provider and adapter identifiers and semantic adapter versions.
- Explicit provider categories, HTTPS endpoints, authentication modes and secret-store references; inline credential material is rejected.
- Explicit platform-wide or tenant-specific scope.
- Bounded unique capability declarations and revision metadata.
- Reasoned provider lifecycle transitions: draft, active, suspended and terminal retired.
- Independent approval by a different actor before activation.
- Tests for unsafe endpoints, secret handling, scope, capability, revision and lifecycle invariants.

## Provider registry API increment (2026-12-27)

- A privileged MAC-only registry API now records strict provider capability manifests in MongoDB Native (migration 0062), with secret-reference-only metadata, platform hosting grant/recent-MFA authorization and integrity-hashed audit evidence.
- New registrations are constrained to the draft state. Direct activation or suspension is rejected; activation must wait for the independent MAC-004 approval workflow.
- The registry describes provider capabilities only. It does not resolve credentials, connect to a provider or provision infrastructure.

## Not yet implemented

- Authenticated MAC controller/workspace and complete permission catalogue/provisioning.
- Durable MongoDB registration/revision history and transactional outbox (initial strict registry, unique indexes and transactional audit write exist; versioned revisions/outbox remain outstanding).
- Runtime adapter registry, provider enablement and tenant-aware capability enforcement.
- Concrete provider connectors, credential resolution/rotation and network egress controls.
- Infrastructure/hosting orchestration, deployment operation lifecycle and provider-specific health checks.
- Circuit breakers, quotas, timeout budgets, retries, telemetry and MAD health projections.
- Independent activation/suspension/retirement approval workflow integration with IAM-005, MFA step-up and immutable IAM-007 audit writer. The registry API currently permits draft registration only.
- Provider conformance suites and real replica-set, cross-tenant HTTP and browser acceptance.

## Security boundaries

This policy validates metadata only. It does not authenticate an administrator, grant a capability, resolve a secret, make network requests or provision infrastructure. Controllers must enforce trusted platform-admin identity, least privilege and recent MFA. Persistence and lifecycle changes must be atomic with audit/outbox evidence. Provider execution must use approved secret management, tenant-bound context, egress allowlists/DNS protections, bounded timeouts, idempotency and redacted telemetry. A retired provider is terminal and must not be reactivated; a replacement requires a new governed registration/version.

## Acceptance gate

MAC-004 is not complete until the full MAC workspace and API are connected to durable registrations, approvals, IAM authorization, audit/outbox, concrete adapters and infrastructure orchestration; MAD exposes authoritative health; and replica-set, tenant-isolation, failure-recovery, security and browser acceptance pass.
