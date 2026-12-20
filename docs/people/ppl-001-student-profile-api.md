# PPL-001 — Tenant-scoped student profile API

## Delivered scope
- GET /people/students/me/profile resolves the authenticated subject through the active tenant's student identity link.
- GET /people/students/:studentId/profile reads a profile after tenant-scoped permission evaluation.
- PUT /people/students/:studentId/profile creates or optimistically updates a profile for an active student registry record.
- Reads and writes use TenantMongoCollectionFactory; tenant identity comes from trusted request context, never request payload.
- Writes use optimistic versions, request-id replay protection, SHA-256 command fingerprints and transactional outbox events.
- The authenticated Student Workspace mounts a read-only profile summary, validates the API response shape, and keys the workspace to the active tenant so tenant changes remount the view.
- Migration 0053 adds a strict MongoDB validator and tenant/student and request-id uniqueness indexes.

## Permissions
- people.student.profile.self.read
- people.student.profile.read
- people.student.profile.manage

Permission catalogue/grant provisioning remains a separate authorization rollout task; route guards fail closed when grants are absent.

## Validation
Service tests cover validation, idempotent replay, stale versions, active-student requirements and self-profile identity resolution. Migration tests cover registration, strict schema/index creation, the strict outbox prerequisite and fail-closed schema drift. A replica-set HTTP acceptance test now covers permission denial, tenant isolation, registrar create/update, student self-read and transactional outbox events. These tests are committed but have not yet been executed in this environment.

## Remaining operational work
- Add the three permissions to the canonical authorization catalogue and tenant grant lifecycle.
- Execute API build, typecheck, unit/migration suites and MongoDB replica-set HTTP integration tests on the exact branch head.
- Extend the read-only student profile workspace with authorized self-service editing and verify tenant-switch, permission-denied and optimistic-conflict UI behavior.
- Confirm migration 0053 against a disposable replica set before release.
