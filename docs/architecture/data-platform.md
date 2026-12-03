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

## Transactions and events
Use MongoDB transactions for workflows whose invariants require atomic multi-document changes. Use a transactional outbox for durable event publication. Consumers must be idempotent and support retries and dead-letter handling.

## Schema and indexes
Maintain versioned, ordered migrations; document compatibility and recovery; review index creation/removal for operational impact; avoid unbounded destructive migrations.

## Operations
Specify data classification, retention, encryption, access logging, backup, restore, disaster recovery and secure deletion before production onboarding. Use synthetic fixtures only.

**Status:** MongoDB connection lifecycle is scaffolded. Initial tenant guard/context/query-scope primitives are committed. Authentication, mandatory tenant-scoped repositories, schemas, migrations, controlled indexes, transactional workflows and outbox remain outstanding. See [tenant context and isolation](tenant-isolation.md).
