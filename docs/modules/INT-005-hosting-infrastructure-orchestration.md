# INT-005 — Hosting and infrastructure orchestration

## Implemented increment

Adds a provider-neutral hosting manifest validator and deterministic provisioning-plan policy.

- Supports explicit provider identity/version/status, supported regions, resource types and capabilities.
- Accepts vault/secret references only; no plaintext credentials are accepted or returned.
- Validates tenant binding, provider/region/resource/capability compatibility and immutable artifact/configuration references.
- Enforces bounded cost estimates and monthly budgets.
- Requires independent fresh approval, network isolation, backup/recovery objectives and production demo-data exclusion for production plans.
- Requires an idempotency key and returns bounded policy decisions without executing provider operations.

## Security and operational boundary

This is policy metadata only. It does not create, scale, delete or restore infrastructure; resolve secrets; call Vercel/cloud APIs; verify provider credentials; reserve capacity; or persist deployment state. Provider references are declarations, not proof of provider authentication or execution.

## Acceptance still outstanding

1. Versioned MongoDB Native provider registry and tenant/platform-scoped provisioning plans.
2. Vault-backed workload identity, provider credential rotation and least-privilege provider adapters.
3. Idempotent provider execution, asynchronous operation tracking, retries, cancellation and rollback.
4. Actual resource quota, cost metering, billing integration and budget enforcement at execution time.
5. Network segmentation, private endpoints, tenant isolation, encryption, backup/restore and regional data-residency enforcement.
6. Independent approval persistence, RBAC/ABAC, audit and transactional outbox.
7. MAC provider/region/credential governance and MAD capacity, spend, health and alert integration.
8. Replica-set concurrency, provider sandbox, cross-tenant negative tests, browser accessibility/E2E and operational drills.

**Status: implementation foundation only.** Do not treat a policy decision as a deployed resource or mark INT-005 complete.
