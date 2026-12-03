# MongoDB-native data platform and tenant isolation

MongoDB is ULMS's native data platform. Production transaction requirements call for a correctly configured replica set.

## Tenant boundaries
- Derive tenant context from authenticated identity and validated authorization, not an untrusted request parameter.
- Scope every tenant-owned read, update and delete.
- Prevent cross-tenant references and identifier-based bypass.
- Carry tenant scope into background jobs, reports, exports, search and event consumers.
- Design unique constraints and indexes with tenant scope where appropriate.
- Separate privileged platform operations from tenant operations and audit them.
- Include negative tests proving tenant A cannot access tenant B data.

## Tenant-owned data access
Tenant-owned CRUD operations should use the tenant-scoped collection boundary. It injects the trusted tenant predicate for reads, updates, deletes and counts; inserts derive tenantId from active context; tenantId cannot be reassigned; aggregation pipelines receive an initial tenant match and reject cross-collection/write stages. Repository methods accept a ClientSession for transaction participation. Direct collection access remains restricted to infrastructure/migration code.

## Transactions and events
The transaction-bound outbox writer and dispatcher are specified in [transactional outbox](transactional-outbox.md). The initial outbox collection validator and dispatch/history indexes are installed through migration 0002.
Use MongoDB transactions for workflows whose invariants require atomic multi-document changes. Use a transactional outbox for durable event publication. Consumers must be idempotent and support retries and dead-letter handling.

## Schema and indexes
Versioned migration runner, migration lock and initial tenant-registry validator/index migration are documented in [MongoDB migrations](mongodb-migrations.md). Replica-set transaction boundary and session rules are documented in [MongoDB transactions](mongodb-transactions.md).


Maintain versioned, ordered migrations; document compatibility and recovery; review index creation/removal for operational impact; avoid unbounded destructive migrations.

## Operations
Specify data classification, retention, encryption, access logging, backup, restore, disaster recovery and secure deletion before production onboarding. Use synthetic fixtures only.

**Status:** MongoDB connection lifecycle, tenant-scoped repository primitives, checksum-verified migration runner, initial tenant-registry schema/index migration and replica-set transaction wrapper are committed. Concrete identity provider, mandatory adoption by every domain repository, live migration/replica-set integration tests, configured event transport, scheduled worker and consumer idempotency remain outstanding. See [tenant context and isolation](tenant-isolation.md).
