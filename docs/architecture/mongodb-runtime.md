# MongoDB runtime foundation

## Implemented scaffold
The API includes a NestJS MongoDB module backed by the official MongoDB Node.js driver. The service manages connection startup and shutdown, applies a bounded connection-pool setting, selects the configured database, performs an initial ping and exposes readiness information. Production startup fails if `MONGODB_URI` is missing; non-production can start without it, while database readiness remains unavailable.

## Configuration
- `MONGODB_URI`: connection string injected through the runtime environment/secret manager.
- `MONGODB_DATABASE`: database name; defaults to `ulms`.
- `MONGODB_MAX_POOL_SIZE`: bounded pool size; defaults to 20 and validates the range 1–500.
- `NODE_ENV`: production startup fails when `MONGODB_URI` is missing. In non-production, the API can start without MongoDB, but readiness remains unavailable.

Do not commit actual connection strings or credentials. Production connection strings must be stored in an approved secret manager.

## Not yet implemented
- Tenant-scoped repositories and trusted tenant context enforcement.
- Collection/schema definitions, versioned migrations and controlled index provisioning.
- Replica-set topology verification and production transaction tests.
- Transactional workflows and transactional outbox.
- Backup/restore and disaster recovery.
- Connection retry/backoff policy beyond the driver's bounded server-selection timeout.

This is a managed connection foundation, not a complete MongoDB data layer or proof of production readiness.
