# MongoDB migrations and index governance

## Migration model

ULMS schema changes are delivered as ordered, versioned migrations under `services/api/src/database/migrations`. Every migration has:
- A zero-padded, immutable version.
- A stable name.
- A SHA-256 checksum derived from its compiled migration function.
- An explicit `up` operation.
- An optional transaction flag for data migrations that are safe and supported inside a replica-set transaction.

Once applied, a migration's name and checksum are immutable. Corrections are delivered as a new forward migration; do not edit an already-applied migration.

## Execution and concurrency

Migrations are never run automatically during ordinary API startup. Run them explicitly with:

```bash
pnpm --filter @ulms/api migrate
```

The runner:
- Acquires a single database-wide migration lease.
- Rejects concurrent migration runners.
- Reads applied versions and validates checksums.
- Applies pending migrations in version order.
- Records a migration only after its operation succeeds.
- Releases the lease in a finally block.

The lock lease is renewed before each migration. Long-running migrations must be split into bounded, restart-safe steps and should not exceed the lease without a documented extension.

## Initial control-plane schema

Migration `0001` creates the platform-level `tenant_registry` collection with strict JSON Schema validation and:
- Unique tenant slug index.
- Tenant status / creation-time index.

The tenant registry is a control-plane collection, not a tenant-owned data collection. Access must be limited to privileged platform services and audited. No demo or tenant records are seeded.

Migration `0005` adds a forward-only correction to the transactional outbox validator. It preserves the checksum of the original `0002` migration while aligning the validator's aggregate type and identifier bounds with the writer contract (128 and 256 characters). Existing outbox collections receive the strict validator through `collMod`; the migration fails closed if the collection expected from `0002` is missing.

Migration `0047` extends the strict `agent_messages` validator with bounded durable execution checkpoints for model rounds, tool calls/results and final responses. Checkpoints are cleared when a message completes, fails terminally or is cancelled.

Migration `0048` adds a bounded `partialResponse` snapshot to the execution checkpoint so authenticated conversation reads can expose in-progress provider token output without exposing the checkpoint object.

## Index standards

- Define indexes from documented query patterns and access paths.
- Put `tenantId` first in tenant-local compound indexes when it is the leading equality predicate.
- Include tenant scope in tenant-local unique constraints.
- Use stable explicit index names.
- Review index build cost and deployment impact before production rollout.
- Do not add speculative or duplicate indexes.
- Record index changes in versioned migrations.
- Admissions intake listing uses `ix_admissions_intake_timeline` (`tenantId`, `opensAt` descending, `_id`) so tenant-scoped timeline reads can use the bounded sort without scanning across intake statuses.

## Rollback and recovery

Prefer forward fixes over destructive down migrations. Every migration must document compatibility, expected duration, failure/restart behavior and recovery. Data migrations should be idempotent, checkpointable and bounded. Back up production data and test restore before high-risk migrations.

**Status:** Migration runner and first tenant-registry migration are committed. No migration has been run against a production database.
