# MongoDB transactional workflow standard

## Platform requirement

ULMS workflows that require atomic multi-document invariants must run on MongoDB replica-set or sharded-cluster topology. Standalone MongoDB is not accepted for production transaction workflows.

## Implemented boundary

`MongoService.withTransaction()`:
- Requires an active MongoDB connection.
- Checks the server `hello` response for replica-set or mongos topology before starting.
- Uses a MongoDB client session.
- Requests snapshot read concern and majority write concern.
- Ends the session in a finally block. If both the transaction and cleanup fail, it preserves both failures in an `AggregateError`. If the transaction succeeds but session cleanup fails, it throws `MongoSessionCleanupError` with `transactionCommitted === true` and the cleanup error attached; callers must treat the business transaction as committed and must not blindly retry the business operation.
- Delegates transient transaction retries to the official driver helper.

Tenant-scoped repository methods accept the same `ClientSession` so all reads/writes in a workflow can participate in one transaction.

## Usage rules

- Keep transaction callbacks short and bounded.
- Do not perform network calls, send email, publish events or trigger irreversible external side effects inside a transaction callback.
- The driver may retry a callback; callback logic must therefore be retry-safe and free of non-idempotent external effects.
- Write durable integration events to an outbox collection inside the same transaction as the business change.
- Publish outbox records after commit; consumers must be idempotent.
- Use explicit idempotency keys for externally retried commands.
- Treat transactions as a consistency tool, not a substitute for sound document design.

## Outstanding work

- Implement domain-specific transactional repositories and workflows.
- Implement transactional outbox records, dispatcher, retry policy and dead-letter handling.
- CI now provisions an ephemeral MongoDB 7.0 single-node replica set and runs a live integration test proving commit and rollback behavior through the real Node.js driver.
- Define transaction duration, retry, timeout and operational monitoring standards.
- Verify the production replica-set deployment, failover behavior and transient transaction retry behavior. CI's live integration test covers real commit and rollback; unit tests cover callback/driver failure propagation, guaranteed session cleanup with controlled driver doubles, and the explicit committed outcome when cleanup alone fails.

**Status:** Transaction boundary and CI replica-set integration coverage are implemented. Production replica-set deployment and operational failover verification remain outstanding.
