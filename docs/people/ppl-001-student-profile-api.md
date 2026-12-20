# PPL-001 — Tenant-scoped student profile API

## Delivered scope
- GET /people/students/me/profile resolves the authenticated subject through the active tenant's student identity link.
- PUT /people/students/me/profile performs self-service updates after resolving active membership, identity link and active student resource from trusted tenant context.
- GET /people/students/:studentId/profile reads a profile after tenant-scoped permission evaluation.
- PUT /people/students/:studentId/profile creates or optimistically updates a profile for an active student registry record.
- Reads and writes use TenantMongoCollectionFactory; tenant identity comes from trusted request context, never request payload.
- Writes use optimistic versions, request-id replay protection, SHA-256 command fingerprints and transactional outbox events.
- The authenticated Student Workspace mounts a tenant-validated profile summary and self-service editor. The workspace reuses a shared runtime/type contract to validate and normalize response fields and bind each response to the active tenant before rendering. Writes carry an idempotency request ID and expected profile version; the API derives student identity from the active tenant identity link.
- A frontend regression contract protects active-tenant response validation, authenticated self-profile routing, optimistic versioning, idempotency and safe unavailable/stale states. The reusable `student-profile-contract.mjs` validator is shared by the workspace and separately unit-tested.
- Migration 0053 adds a strict MongoDB validator and tenant/student and request-id uniqueness indexes.

## Permissions
- people.student.profile.self.read
- people.student.profile.self.manage
- people.student.profile.read
- people.student.profile.manage

Permission catalogue/grant provisioning remains a separate authorization rollout task; route guards fail closed when grants are absent.

## Validation
Service tests cover validation, idempotent replay, stale versions, active-student requirements and self-profile identity resolution. Migration tests cover registration, strict schema/index creation, the strict outbox prerequisite and fail-closed schema drift. A replica-set HTTP acceptance test now covers permission denial, tenant isolation, registrar create/update, student self-read and self-update, and transactional outbox events. These tests are committed but have not yet been executed in this environment.

## Remaining operational work
- Add the four permissions to the canonical authorization catalogue and tenant grant lifecycle.
- Execute API build, typecheck, unit/migration suites and MongoDB replica-set HTTP integration tests on the exact branch head.
- Verify tenant-switch, permission-denied and optimistic-conflict UI behavior in browser E2E tests.
- Confirm migration 0053 against a disposable replica set before release.
