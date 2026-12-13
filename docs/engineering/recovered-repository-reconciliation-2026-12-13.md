# Recovered repository reconciliation update — 2026-12-13

## Verified repository state

Both repositories are accessible through their respective connected GitHub accounts and use `main` as the default branch:

- Recovered original: https://github.com/helloinnovators4/ulms
- Current development repository: https://github.com/developulms/ulms

The current development repository remains the integration target for ongoing work. Neither repository is to be overwritten wholesale. Preserve unique implementation, tests, documentation and history from both until subsystem-level equivalence and acceptance are demonstrated.

## Work completed in this update

Pull request [#350](https://github.com/developulms/ulms/pull/350) was merged into `developulms/ulms:main` using squash merge.

- Scope: bounded MAC platform-audit event reads and exports.
- Security: recent signed OIDC MFA step-up; separate active `audit.read` and `audit.export` grants; bounded date range, pagination and explicit field projection.
- Audit: hash-integrity evidence for successful and denied read/export attempts; fail closed if audit evidence cannot be committed.
- Tests: unit and MongoDB replica-set HTTP integration coverage.
- Exact-head required checks before merge: CodeQL, TypeScript/JavaScript analysis, workspace install/typecheck/build, required governance documents and dependency review all completed successfully.
- Merge commit: `19f8ce91ff0fcfe00d7ed1a6a4962efd21cb9c26`.
- Post-merge CI was queued when this update was recorded; it is not represented as passed here.

## Repository inventory observations

At the inspected mainline snapshots:

| Inventory | Current development | Recovered original |
|---|---:|---:|
| Recursive Git tree entries (files and directories) | 570 | 392 |
| Backend source root | `services/api/` | `apps/api/` |
| Backend tree entries | 242 | 157 |
| Documentation root | `docs/` | `DOCS/` |
| Frontend root | `apps/web/` | `apps/web/` |

The path-level comparison found 533 paths present only in the current development tree and 355 paths present only in the recovered original tree. These are path differences, not counts of missing features: package roots, file names, test formats and documentation layouts differ. A raw file copy or path-count comparison would therefore be unsafe.

The recovered original contains a substantial NestJS/MongoDB API implementation under `apps/api/`, including academic Gradebook, tenant context, OIDC, authorization, platform administration, audit, demo-data governance, schema migrations and replica-set tests. The current development repository has a distinct NestJS/Fastify API under `services/api/`, with academic, admissions, authentication, authorization, tenancy, MongoDB migrations, transactional outbox, platform administration, system workers and integration tests. These implementations require semantic and test-level comparison, not a basename-only merge.

## Product/module accounting — keep definitions separate

The current catalogue remains 91 atomic product modules across 16 workstreams: 11 In progress, 80 Planned, 0 fully implemented and verified. These are roadmap labels and must not be interpreted as 11 complete modules.

The recovered original's earlier delivery register remains 32 specified modules: 0 complete, 7 foundation-only and 25 not started. The original also has 38 workspace destinations. The 91-module catalogue, 32 legacy specification entries and 38 workspace destinations are different units. Do not add them together or substitute one for another.

The existing 91-row proposed workspace crosswalk is useful traceability, but it is not yet a reviewed acceptance-criteria crosswalk from all 32 legacy DOC specifications to the 91 atomic IDs. Any unmapped or partially decomposed requirements must remain explicitly open.

## Required reconciliation and operationalization backlog

1. Complete a reviewed 91-atomic-module ↔ 32-legacy-DOC ↔ 38-workspace crosswalk, including acceptance criteria, supersession, overlaps, gaps and evidence links.
2. Build a subsystem-level file and behavior crosswalk for the two API implementations: authentication/OIDC/session revocation; trusted tenant context and tenant-scoped persistence; RBAC/ABAC and privileged grants; MAC/MAD; audit integrity; demo-data controls; MongoDB migrations/transactions; Gradebook; academic domains; outbox/workers; integrations.
3. Compare frontend components, navigation, role workspaces, API contracts and tests. Preserve the approved interface direction and all unique workspace functionality.
4. Reconcile CI, Node/pnpm baselines, dependency overrides, TypeScript configuration and workspace scripts in a dedicated tested change. Do not copy manifests or lockfiles blindly.
5. Transfer missing or superior implementations through small reviewable PRs. Require exact-head typecheck, lint/static analysis, unit tests, production build, MongoDB replica-set integration, security/dependency checks and repository governance.
6. Reconcile documentation under the approved `docs/` root while retaining source history and traceability. Update roadmap and delivery counts only when module-level acceptance evidence exists.
7. Close remaining production acceptance gates separately: live least-privilege database roles, real deployment/secrets wiring, backup/restore, production-like topology/load, failover and in-flight transaction recovery, provider integrations, operational monitoring and end-to-end institutional workflows.

## Status boundary

This update records one merged MAC audit-read/export increment and a fresh repository inventory. It does not claim that repository reconciliation, the 91-module programme, the full frontend, production deployment or production readiness is complete. Continue from the backlog above and keep all claims tied to repository commits and reproducible test evidence.
