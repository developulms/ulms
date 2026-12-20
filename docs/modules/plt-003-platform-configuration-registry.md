# PLT-003 — Platform configuration registry

**Status:** In progress — validation policy foundation only.

## Scope

Provide a typed, scoped registry for non-secret platform and tenant configuration. Configuration values are versioned records; platform defaults and tenant overrides must remain distinguishable. This policy is a validation boundary, not a persistence or authorization implementation.

## Implemented increment

- Strict namespaced configuration key and scope validation.
- Positive safe-integer version validation.
- Defensive copy of JSON-compatible values and recursive freezing.
- Rejects prototype-pollution keys, non-finite numbers, unsupported object values, excessive nesting and oversized payload structures.
- Rejects secret/credential-shaped property names; credentials belong in the approved secret-management system.
- Focused automated tests for valid records, mutation isolation and invalid/hostile input.

## Acceptance still outstanding

- MongoDB Native tenant/platform collections or approved shared collection with explicit scope keys, strict validators and unique indexes.
- Atomic version compare-and-set updates, immutable revision history and migration support.
- Tenant context enforcement, platform-versus-tenant authorization and privileged approval for global changes.
- Audit records and transactional outbox events for every create/update/retire operation.
- MAC configuration administration, environment/provider synchronization and MAD health/ drift visibility.
- Typed consumers, schema compatibility controls, cache invalidation and safe rollout/rollback.
- Replica-set transaction, cross-tenant negative, HTTP authorization and UI end-to-end acceptance.

Do not store secrets in this registry. Do not mark PLT-003 complete until persistence, authorization, audit, integrations and acceptance gates pass.
