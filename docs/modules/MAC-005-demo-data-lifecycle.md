# MAC-005 — Demo-data lifecycle management

**Status:** In progress — protected lifecycle execution vertical slice is implemented and covered by service, repository and replica-set HTTP integration tests. Whole-module acceptance remains open.

## Verified implementation on main before this status reconciliation

- Platform-scoped synthetic demo dataset manifests are stored separately from tenant-owned data.
- Dataset creation accepts only TEST or SANDBOX environments; PRODUCTION is rejected.
- Fixture manifests require explicit `demoOnly: true`, synthetic labels and bounded scalar attributes; sensitive identifiers/contact fields and phone-like values are rejected.
- Dataset creation starts disabled and visible, preventing accidental consumption before an explicit approved enable action.
- Supported lifecycle actions are create, enable, disable, hide, unhide and remove.
- Lifecycle requests use a two-person approval flow: a distinct privileged administrator decides the request, and the requester/another administrator executes it with fresh platform-admin step-up.
- Approval decisions, execution, dataset state transitions and integrity-hashed platform audit events share MongoDB transaction boundaries.
- Expired, replayed, stale-state, self-approved and unauthorized actions fail closed.
- Inventory reads expose metadata and record counts, not fixture payloads.
- MAC frontend contract and console support inventory, approval and execution-state handling.
- Focused service and repository tests cover synthetic validation, invalid production environment, authorization, two-person separation and state transitions.
- Replica-set HTTP integration tests cover create, enable, disable, hide, unhide, remove, approval/execution state and audit integrity.

## Remaining acceptance work

1. Run and retain exact-head replica-set integration evidence on the merged commit and CI environment; the integration test skips when no replica-set URI is configured.
2. Complete browser-level MAC journeys for every lifecycle state, approval expiry, denied access, error recovery and concurrent operators.
3. Verify tenant isolation and platform-only visibility across all consuming services, workers, caches, exports and background jobs.
4. Add operational monitoring, retention/cleanup policy, restore verification and bounded bulk lifecycle controls.
5. Verify production environment configuration cannot route demo fixture reads or writes into production data paths.
6. Complete accessibility, performance/load and security regression acceptance.
7. Document operator runbooks, demo dataset provenance and safe recovery after interrupted lifecycle operations.

## Production-data safety invariant

Demo datasets are synthetic and platform-managed. Only TEST and SANDBOX are permitted. No production seeding or mixing of demo records with institutional production records is allowed. Disabling, hiding and removing a dataset must not bypass audit or authorization controls.

## Acceptance gate

MAC-005 remains **In progress** until the browser and replica-set lifecycle journeys, all-consumer tenant/platform isolation, production-path exclusion, operational monitoring/retention, accessibility and load/security acceptance are demonstrated on the authoritative branch.
