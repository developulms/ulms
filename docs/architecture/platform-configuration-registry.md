# PLT-003 — Platform configuration registry (delivery slice)

## Scope of this increment

This change introduces the MongoDB-native storage foundation for versioned platform and tenant configuration records.

- A strict collection validator constrains the record envelope and rejects unknown top-level fields.
- Configuration records carry an explicit `platform` or `tenant` scope, tenant identifier, key, revision, current-version marker, change reason, actor and timestamp.
- A unique revision index prevents duplicate versions for a scoped key.
- A partial unique index permits only one current revision for a scoped key.
- A history index supports scoped chronological inspection.
- Migration execution requires the strict transactional outbox foundation and fails closed on schema drift.

## Security and integrity boundaries

This migration does not itself authorize configuration writes or establish trusted tenant context. Callers must not accept tenant identifiers or actor identities from untrusted request bodies. The future service/controller integration must derive tenant scope from the verified request principal and platform scope from an explicitly authorized platform-administrator context.

Configuration values are structured data, not a secret store. Credentials and secret material must be represented only by approved external secret references and must never be copied into this collection, audit payloads or logs.

## Remaining PLT-003 acceptance work

- Add authenticated API/service operations for read, create revision, promote current revision and history.
- Enforce platform-versus-tenant scope with trusted identity context and explicit permission checks.
- Persist configuration changes and transactional outbox/audit evidence in the same MongoDB transaction.
- Add replica-set HTTP integration tests for tenant isolation, platform authorization, optimistic concurrency and rollback.
- Integrate MAC configuration screens and MAD operational visibility; preserve approved environment-to-Vercel synchronization controls.
- Add schema-specific validation for each registered configuration key and safe secret-reference handling.

PLT-003 remains **In progress only after the programme catalogue is deliberately advanced**; this PR is a storage foundation slice and does not complete the module. The canonical module catalogue remains unchanged until the remaining acceptance work is implemented and verified.
