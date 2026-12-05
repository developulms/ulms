# ULMS transactional outbox and durable events

## Atomic write contract

A domain service must perform its MongoDB business writes and append the corresponding outbox event within the same MongoDB transaction:
1. Start a replica-set transaction through `MongoService.withTransaction()`.
2. Perform tenant-scoped repository writes using the transaction's `ClientSession`.
3. Append an event through `OutboxWriter.append(event, session)`.
4. Commit the transaction.
5. A separately authorized system worker may later claim committed outbox records and publish them through a configured transport.

The outbox writer requires a live transaction session and derives `tenantId` from trusted tenant context. It writes through `TenantMongoCollectionFactory`, not a raw MongoDB collection, so the tenant-owned outbox insert follows the same repository boundary and tenant immutability rules as domain records. Callers cannot choose a different tenant.

## Event envelope

Each event stores:
- Stable event ID.
- Tenant ID.
- Event type and schema version.
- Aggregate type (non-empty, trimmed, at most 128 characters) and identifier (non-empty, trimmed, at most 256 characters).
- Bounded JSON payload.
- Status, attempt count and timestamps.
- Publication lease owner/expiry.
- Bounded non-sensitive last-error marker.

Payloads must be plain JSON objects containing only null, strings, booleans, finite numbers, arrays and plain objects. The writer rejects cycles, sparse arrays, custom-prototype arrays, symbols, accessors, prototype-bearing objects, prototype-sensitive keys, unsupported values, excessive nesting, excessive node counts and payloads over 256 KiB. It accounts for serialized UTF-8 bytes incrementally while snapshotting—including JSON escaping, object keys and structural delimiters—and rejects oversized strings before creating a potentially large escaped representation. It copies the payload into a deeply frozen snapshot before the MongoDB insert, so later caller mutation cannot alter the event being persisted.

Payloads should contain only the minimum information required by consumers. Avoid credentials, secrets and unnecessary student/staff personal data. Consumers should fetch additional authorized data through their own tenant-scoped access paths.

## Dispatch lifecycle

`OutboxRepository` atomically claims one eligible event at a time using a lease. Lease duration is bounded between five seconds and one hour, and lease owner identifiers are bounded. This avoids multiple workers publishing the same unexpired lease. The dispatcher:
- Publishes through an injected transport adapter.
- Marks an event published only when the worker still owns the lease.
- Applies bounded exponential retry delay only when transport publication fails.
- Moves events to dead-letter status after the configured maximum attempts.
- Leaves expired processing leases eligible for recovery after worker failure.

Provider exception messages are never persisted because they may contain credentials, connection strings, personal data or remote response bodies. The repository records a fixed non-sensitive failure marker; detailed provider diagnostics belong in a separately secured, redacted observability pipeline.

Delivery is **at least once**, not exactly once. A transport can succeed while the acknowledgement fails; consumers must deduplicate by event ID and be idempotent. The dispatcher deliberately treats transport publication and MongoDB acknowledgement as separate failure boundaries: if publishing succeeds but `markPublished` fails, it propagates the acknowledgement error and leaves the lease to expire. It must not misclassify that case as a transport failure or attempt a second state transition; redelivery after lease expiry is the safe at-least-once recovery path.

**Security gate:** `OutboxDispatcher` is currently a provider internal to `OutboxModule` and is deliberately not exported to application modules. A regression test asserts that only `OutboxWriter` is exported and that dispatcher/repository internals remain private. Its raw cross-tenant repository is restricted to this infrastructure path. Do not activate a worker or expose dispatch calls until a dedicated system-worker execution identity, explicit authorization policy, audit lifecycle, bounded runtime configuration and operational shutdown behavior exist. The unconfigured transport must remain non-publishing.

## Privileged worker identity and audit

The outbox dispatcher must run only inside a verified system-worker context with the explicit `outbox.dispatch` permission. Every dispatch batch and controlled replay must emit correlated append-only audit records through `SystemWorkerAuditService`, requiring `audit.write`. The fail-closed identity verifier and audit contract are documented in [system-worker security](system-worker-security.md). The worker module is not yet active and the dispatcher remains module-private.

## Operational safeguards

- Use a durable transport with authenticated delivery and bounded timeouts.
- Monitor pending age, retry counts, expired leases and dead-letter volume.
- Define retention and archival for published/dead-letter records before production scale.
- Provide controlled replay tooling with authorization and audit.
- Never publish external side effects from inside a MongoDB transaction callback.
- Keep worker concurrency and lease durations aligned with transport timeouts.
- Carry tenant ID through every event and consumer; consumers validate tenant context before domain access.

## Current status

**In progress:** outbox envelope, transaction-bound writer with strict immutable JSON payload snapshots and tenant-scoped collection enforcement, atomic lease repository, retry/dead-letter dispatcher and initial collection validator/index migration are committed. The dispatcher remains module-private pending system-worker authorization. No transport adapter, scheduled background worker, replay console, operational metrics or consumer implementation is configured yet.
