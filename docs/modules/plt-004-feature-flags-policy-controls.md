# PLT-004 — Feature flags and policy controls

**Status:** In progress — pure policy and evaluation foundation only.

## Scope

Provide environment-aware platform flags and tenant-specific overrides with deterministic percentage rollout. Flag evaluation must receive tenant identity from trusted request/job context; a caller must never choose another tenant's identity to obtain a feature.

## Implemented increment

- Strict namespaced key, scope, environment, enabled-state, rollout and version validation.
- Tenant-scoped rules require a tenant identifier; platform rules reject tenant identifiers.
- Deterministic stable cohort bucketing for percentage rollout.
- Pure evaluator denies environment mismatch, tenant mismatch, disabled flags and zero-percent rollout.
- Focused automated tests for scope isolation, malformed values and evaluation outcomes.

## Acceptance still outstanding

- MongoDB Native persistence, strict schema validators and unique indexes by scope/tenant/environment/key.
- Trusted tenant-context integration and authorization for flag creation, modification and evaluation.
- Atomic version compare-and-set, audit trail and transactional outbox.
- Platform defaults and tenant override precedence, documented deny-safe behavior and cache invalidation.
- MAC controls for flag lifecycle and staged rollout; MAD visibility for adoption, errors and rollout health.
- Typed SDK/API integration, frontend consumption, kill-switch and rollback controls.
- Replica-set, cross-tenant negative, HTTP authorization, worker-context and browser end-to-end acceptance.

This increment is not a production feature-flag service and must not be used as an authorization boundary. Keep PLT-004 In progress until all acceptance gates pass.
