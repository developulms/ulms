# PLT-003 — Platform configuration registry (current-main delivery slice)

## Scope
Adds a MongoDB-native foundation for versioned, non-secret platform and tenant configuration. The registry distinguishes global platform defaults from tenant overrides and preserves immutable revision history.

## Storage and integrity
- Strict MongoDB collection validation rejects unknown record fields.
- Records carry explicit platform/tenant scope, tenant identifier, configuration key, revision, current marker, actor, reason and timestamp.
- A unique scoped revision index prevents duplicate versions.
- A partial unique index permits one current revision per scoped key.
- A scoped chronological index supports history inspection.
- Migration 0058 requires the strict transactional outbox foundation and fails closed on validator drift.

## Security boundaries
This migration and pure policy do not authorize writes or establish trusted tenant context. Services must derive tenant scope from verified principals and platform scope from an explicitly authorized platform-administrator context. The collection is not a secret store; credentials must remain in approved secret management.

## Remaining acceptance
- Authenticated API/service operations for read, create revision, promote current revision and history.
- Trusted tenant context and explicit platform-versus-tenant permissions.
- Atomic configuration, audit and transactional outbox writes.
- Replica-set HTTP integration tests for tenant isolation, platform authorization, optimistic concurrency and rollback.
- MAC configuration administration and MAD visibility, including controlled environment/provider synchronization.
- Per-key schema validation, safe secret references, typed consumers, compatibility controls and rollout/rollback.
