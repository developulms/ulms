# Recovered repository source-tree reconciliation audit

**Audit date:** 2026-12-11  
**Compared repositories:** `helloinnovators4/ulms` (recovered original) and `developulms/ulms` (current implementation repository)  
**Compared refs:** each repository's `main` branch, recursive Git tree snapshots.  
**Purpose:** preserve the recovered work, identify duplicate/renamed paths, and migrate capabilities deliberately without replacing the current MongoDB-native platform architecture.

## 1. Verified tree comparison

| Measure | Current `developulms/ulms` | Recovered `helloinnovators4/ulms` |
|---|---:|---:|
| Tracked blob files | 232 | 374 |
| Paths present in both trees | 20 | 20 |
| Paths only in current tree | 212 | — |
| Paths only in recovered tree | — | 354 |

Both recursive tree responses were complete (GitHub did not mark either tree truncated). The 354 recovered-only paths are not 354 independent features: many are phase documents, test files, implementation files under the former `apps/api` layout, and files whose equivalents have been moved or redesigned in the current repository. A path-only comparison must not be interpreted as a feature-completion comparison.

Recovered-only path distribution:
- `DOCS/`: 178 files.
- `apps/`: 172 files.
- `.github/`: 1 workflow.
- Root tooling/configuration: 3 files (`eslint.config.mjs`, `scripts/check-doc-register.mjs`, `tsconfig.base.json`).

## 2. Important recovered capabilities requiring evidence-led reconciliation

The recovered repository contains substantial work not represented by the same paths in the current repository:

### Platform security, MAC and MAD
- Platform-admin approval and grant lifecycle, including audit coupling.
- MAC authorization-policy management API and console.
- MAC demo-data governance, standard fixtures, and tenant fixture consumer.
- MAD read-only operations overview API and UI.
- Platform audit read/export, correlation, integrity and authorization-outcome records.
- Tenant membership, tenant authorization policy and institutional resource target loading.
- MongoDB audit privilege policy and verification.

### Academic / Gradebook / student results
- Gradebook service/controller and extensive unit/integration tests.
- Trusted course roster reads and enrollment eligibility/session coordination.
- Assessment submission, score serialization and moderation/publication.
- Versioned grading-scheme registry, activation/retirement and result mapping.
- Immutable course-result snapshots, student provenance and student identity projection.
- Student academic result history and cursor pagination.
- Institutional result-release governance, ledger-chain integrity, history pagination and release workspace.
- Student released-results read model, self-service authorization and workspace UI.

### Frontend, PWA and interface
- Workspace shell and shared UI primitives.
- Accessible tabs, dashboard layouts, Gradebook workspace migration and data tables.
- Shareable workspace routes and navigation.
- MAC authorization-policy and demo-data consoles.
- MAD operations overview UI.
- Student released-results workspace.
- OIDC session provider, PWA update prompt and PWA build verification.
- Additional web tests for accessibility, navigation, policy consoles and student result workflows.

### Platform engineering and MongoDB safeguards
- Schema migration runner, lock and migration entrypoint guards.
- Tenant-scoped collection boundary and raw collection access boundary tests.
- MongoDB client construction/import boundary tests.
- Transaction integration tests and audit-privilege verification.
- MongoDB SRV validation/security remediation.
- Runtime-private tenant request context and MongoDB handle protections.
- Deterministic three-node election, transient transaction retry, primary stepdown, unknown commit result, connection-loss and post-commit acknowledgement-loss acceptance phases.

## 3. Current repository capabilities that must remain authoritative

The current repository has a different and more explicit architecture:
- `services/api` NestJS/Fastify API organization.
- Current MongoDB-native service and tenant collection abstractions.
- Current authentication and authorization boundaries.
- Current migration registry and transactional outbox.
- Current `docs/` documentation structure, security workflows and governance.
- Current 91-row atomic module catalogue.
- Current application shell and module-catalogue foundations.

Recovered code must be ported through these current abstractions. Do not copy the former `apps/api` implementation wholesale, bypass tenant context, introduce a second MongoDB abstraction, or restore old dependencies without a compatibility and security review.

## 4. Prioritized migration work queue

| Priority | Workstream | Reconciliation action | Acceptance evidence |
|---|---|---|---|
| P0 | Source traceability | Extract all recovered DOCS requirements and phase IDs into current `docs/`; map each to current module IDs and code/tests. | No source requirement silently dropped; duplicate/superseded requirements explicitly mapped. |
| P0 | MAC/MAD governance | Compare recovered API/UI/security work against current `docs/governance/mac-mad.md`, authorization, audit and demo-data contracts. Port missing capabilities using current services. | Tenant/platform boundary tests, approval/audit atomicity tests, demo-data isolation tests, UI tests. |
| P0 | Gradebook and results | Continue from current LRN-005 assessment foundation; inspect each recovered phase 43–88 and port roster, submission, moderation, schemes, snapshots, releases and student history incrementally. | Replica-set transaction, concurrency, immutable-result, authorization and cross-tenant tests. |
| P0 | Frontend | Reconcile recovered `apps/web/src` workspaces with current `apps/web/src`; preserve approved modular multi-card/multi-tab shell and route architecture. | Responsive accessibility and component/workspace tests; production build and PWA verification. |
| P1 | Identity/security | Map OIDC, tenant membership, platform admin approvals/grants and audit controls to current authentication/authorization implementation. | Real IdP/JWKS acceptance, token rotation/revocation, privilege and audit tests. |
| P1 | MongoDB resilience | Port missing replica-set election, transaction retry and migration-boundary tests into current CI topology. | Deterministic failure/recovery tests against replica-set CI; no test-only claims presented as production proof. |
| P1 | Offline/device | Reconcile PWA cache boundaries, device security and synchronization contracts with current service-worker implementation. | Offline isolation, cache invalidation, durable sync and device revocation tests. |
| P2 | Tooling/docs | Review recovered dependency-audit workflow, ESLint config, TypeScript base config and documentation register script individually. | No conflicting CI or config; current package manager/lockfile remains consistent. |

## 5. Rules for closing reconciliation items

1. Every recovered phase/document receives a current `docs/` destination and a disposition: ported, equivalent, superseded, duplicate, or explicitly deferred.
2. “Equivalent” requires implementation and test evidence, not a matching filename or a high-level claim.
3. Preserve source identifiers and phase references so that historical traceability remains possible.
4. Port code in small PRs, each using current tenant-context, authorization, MongoDB, outbox, migration and UI conventions.
5. Update the 91-module catalogue only when implementation status and acceptance evidence change.
6. Do not mark a module complete merely because one API slice or workspace exists.
7. Do not deploy or run production migrations as part of source reconciliation without environment-specific verification.

## 6. Immediate next engineering slices

1. Extract and reconcile the recovered phase/document register (DOCS/DOC-073 through DOC-122 and the master traceability documents).
2. Inspect recovered MAC/MAD services and tests against the current authorization/audit foundation; port the highest-value missing API slice.
3. Inspect the recovered frontend workspace shell and Gradebook/MAC/MAD components; port missing UI capabilities without changing the approved current design.
4. Continue the Gradebook lifecycle after assessment definitions: tenant-bound roster reads, score submission, moderation and immutable result snapshots.
5. Expand the replica-set CI suite with deterministic transaction retry and failover tests.

## 7. Audit limitations

This is a recursive tree/path audit, not a semantic line-by-line code equivalence review. It does not assert that every recovered-only file is missing functionality from the current product. Each priority item still requires reading the relevant source files, adapting them and proving the behavior with current tests. Neither repository's file count is a product-completion metric.


## Updated recursive source-tree evidence — 2026-12-12

A new complete, non-truncated recursive Git-tree comparison measured 392 entries in the recovered `helloinnovators4/ulms` tree and 445 in current `developulms/ulms` main. Recovered tree groups: 37 `apps/web/`, 157 `apps/api/`, 178 `DOCS/`; current main: 126 `apps/web/`, 182 `services/api/`, 102 `docs/`. These are path counts only and must not be used as product completion metrics.

The recovered tree's Phase 43–88 Gradebook series and Phase 89 MongoDB driver remediation were inspected. The current Gradebook controller at main SHA `45612c268d146d49307ee7ee144e9e961e1d8a50` has no weighted-result, grading-scheme, result-snapshot, institutional-release or student-history routes. The recovered course-offering-bound grading scheme and result workflows are therefore high-priority safe-port candidates, not current-repository completed work.

See [Phase 147 source parity findings](recovered-gradebook-source-parity-phase-147.md) for source paths, capability-by-capability disposition, architecture differences, and the prioritized port sequence.
