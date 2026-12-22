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
- Migration 0055 adds a strict MongoDB validator and tenant/student and request-id uniqueness indexes.

## Permissions
- people.student.profile.self.read
- people.student.profile.self.manage
- people.student.profile.read
- people.student.profile.manage

Permission catalogue/grant provisioning remains a separate authorization rollout task; route guards fail closed when grants are absent.

## Validation
Service tests cover validation, idempotent replay, stale versions, active-student requirements and self-profile identity resolution. Migration tests cover registration, strict schema/index creation, the strict outbox prerequisite and fail-closed schema drift. A replica-set HTTP acceptance test now covers permission denial, tenant isolation, registrar create/update, student self-read and self-update, and transactional outbox events. PR #1012 merged this vertical slice. Exact-head CI completed the API build/typecheck and full test suite with 1,180 passing tests, 0 failures and 0 skipped tests; the workflow started a three-member MongoDB replica set and the student-profile HTTP acceptance test passed. CodeQL, dependency review, API container build and repository governance also passed.

## Mainline merge and verification (2026-12-22)

PR [#1012](https://github.com/developulms/ulms/pull/1012) merged at `c4052927e234fe9818e7568a44bdf0e10ff88030`. The exact-head workflow included a three-member MongoDB replica set; all 1,180 API tests passed with no failures or skips, including the student-profile HTTP acceptance test. CodeQL, dependency review, API container build and governance passed. Browser end-to-end testing and operational/privacy lifecycle work remain outstanding.

## Mainline rebase note (2026-12-22)

The PPL-001 vertical slice was rebased onto current mainline. The prior branch's migration 0055 conflicted with the already-merged communication-preferences migration. The rebased profile migration is 0055, registered after 0054 library catalog. The authenticated student portal now mounts the profile workspace. The module remains partial pending permission-catalogue/grant provisioning, replica-set HTTP acceptance, browser E2E and privacy/records-lifecycle work.

## Remaining operational work
- Add the four permissions to the canonical authorization catalogue and tenant grant lifecycle.
- Add the four permissions to the canonical authorization catalogue and tenant grant lifecycle.
- Verify tenant-switch, permission-denied and optimistic-conflict UI behavior in browser E2E tests.
- Add browser E2E for tenant-switch, permission-denied and optimistic-conflict flows; verify field-level privacy, consent/legal basis, retention and full records lifecycle before production acceptance.
