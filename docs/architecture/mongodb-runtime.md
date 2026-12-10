# MongoDB runtime foundation

## Implemented foundation

The API includes a NestJS MongoDB module backed by the official MongoDB Node.js driver 7.10.0. The API package declares Node.js >=20.19.0, matching the driver's runtime requirement. The service manages connection startup and shutdown, applies a bounded connection-pool setting, selects the configured database, performs an initial ping and exposes readiness information. Production startup fails if `MONGODB_URI` is missing; non-production can start without it, while database readiness remains unavailable.

The repository also contains:
- A tenant-context service and request guard/interceptor that bind authorized tenant context to asynchronous execution.
- A tenant-scoped MongoDB collection boundary for scoped reads, inserts, updates, deletes, counts and aggregations, including immutable tenant ownership and ClientSession propagation.
- A versioned migration registry and runner with migration locking and checksum validation.
- Initial tenant registry, academic calendar, academic organization and outbox schema migrations.
- A transaction wrapper that verifies replica-set or sharded-cluster topology before starting a transaction, uses snapshot read concern and majority write concern, and closes the session.
- Focused unit tests for transaction topology/session behavior and tenant-scoped data access.

These are implementation foundations. They do not prove that every domain repository uses the tenant-scoped boundary or that a live production replica set has been validated.

## Configuration

- `MONGODB_URI`: connection string injected through the runtime environment/secret manager.
- `MONGODB_DATABASE`: database name; defaults to `ulms`.
- `MONGODB_MAX_POOL_SIZE`: bounded pool size; defaults to 20 and validates the range 1–500.
- Runtime baseline: Node.js >=20.19.0 for the MongoDB driver 7.10.0.
- `NODE_ENV`: production startup fails when `MONGODB_URI` is missing. In non-production, the API can start without MongoDB, but readiness remains unavailable.

Do not commit actual connection strings or credentials. Production connection strings must be stored in an approved secret manager.

## MongoDB driver security baseline

The API uses MongoDB Node.js driver 7.10.0. This is above the fixed version for GHSA-qmhq-mh7j-xr7c / CVE-2026-126837 (fixed in 7.8.0), which affects SRV host validation in earlier driver versions. The driver 7.10.0 line also includes the subsequent 7.9 security fixes. Keep the driver version and pnpm lockfile synchronized; do not accept a downgrade to 6.x as a remediation. The dependency-review workflow must remain green before merge.

## Remaining work

- Verify replica-set topology, transaction retry behavior and migration execution against a disposable integration replica set.
- Complete automated enforcement and adoption of the tenant-scoped repository boundary by every tenant-owned domain repository.
- Complete cross-tenant negative integration tests for API, jobs, events, reports and exports.
- Define production backup/restore, retention, disaster recovery, encryption and secure deletion controls.
- Configure production secret management, monitoring and operational alerting.
- Validate connection retry/backoff and pool sizing under representative workload.

## Production-readiness statement

No production database migration has been executed or verified. A managed connection, tenant-scoped repository primitive, migration runner and transaction boundary are committed, but the complete production MongoDB data platform is not yet accepted.
