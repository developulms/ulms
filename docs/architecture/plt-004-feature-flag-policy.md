# PLT-004 — Feature flags and policy controls (evaluation-engine increment)

## Implemented

This increment introduces a deterministic, fail-closed feature-flag policy evaluator for platform and tenant-scoped flags.

- Platform flags are global and cannot carry a tenant owner; tenant flags must identify exactly one tenant.
- Evaluation requires explicit tenant, subject, environment and clock context. The caller must supply identity values from verified request context, never request-body values.
- Flags can be restricted to deployment environments and effective time windows.
- Percentage rollout is stable for a given flag, tenant and subject using a SHA-256-derived bucket.
- Definitions validate key syntax, scope, rollout bounds, environment uniqueness, revision and canonical timestamps.

## Security and operational boundaries

This is a policy evaluation library, not a feature-flag administration API. It does not grant access or replace RBAC/ABAC. Administrative creation, updates and rollout changes must be permission-gated, tenant-scoped, versioned and audited. Evaluation results should be observable without logging sensitive user attributes.

## Remaining acceptance work

- Persist versioned flag definitions in MongoDB with strict schema and unique current-revision constraints.
- Add authenticated MAC/API administration with RBAC/ABAC enforcement and audit/outbox transactions.
- Derive evaluation context from trusted tenant/session/environment providers.
- Add tenant override precedence and policy conflict semantics, cache invalidation and cross-instance consistency.
- Integrate feature checks into module APIs and frontend navigation/actions.
- Add replica-set HTTP tests for tenant isolation, concurrent revision changes and rollback.

PLT-004 remains an implementation increment; the programme catalogue is unchanged.
