# ULMS repository audit — 2026-12-03

**Repository:** [developulms/ulms](https://github.com/developulms/ulms)  
**Default branch:** `main`  
**Observed main commit for this refresh:** `eeb3f1cf920dde5a4412191c4d51f4d83d90bf0d`  
**Audit type:** Repository, architecture, implementation-status and delivery-governance reconciliation  
**Result:** Repository reachable; implementation foundations present; production readiness not established.

## 1. Repository access and structure

The connected GitHub account `developulms` has administrator, maintain, push, pull and triage permissions on the public repository. The default branch is `main`.

The repository contains:
- `apps/web`: React, TypeScript and Vite interface foundation with Tailwind CSS v4 and PWA plugin configuration.
- `services/api`: NestJS/Fastify API, MongoDB driver integration, tenancy, authentication, authorization, migration, outbox and academic domain foundations.
- `docs/`: architecture, engineering, governance, interface, module catalog, quality and roadmap documentation.
- `.github/workflows`: workspace CI, CodeQL, dependency review and repository governance workflows.
- `tests/`, `infra/`, `packages/` and `tooling/`: reserved workspace areas; not all contain implemented capabilities.

## 2. Product module accounting

The atomic module catalog v0.1.0 contains exactly 91 module rows across 16 product-domain groupings.

| Status | Count |
|---|---:|
| In progress | 6 |
| Planned / not started | 85 |
| Fully implemented | 0 |
| Verified | 0 |
| Remaining, including in-progress | 91 |

The six in-progress modules are PLT-001, PLT-005, IAM-003, IAM-004, ACA-001 and INT-003. Workstreams, UI scaffolds and shared foundation components are not counted as completed product modules.

## 3. Implementation evidence

### Present in the repository

- React/TypeScript/Vite interface foundation, Tailwind styling and PWA plugin setup.
- NestJS API using Fastify and OpenAPI bootstrap.
- Official MongoDB Node.js driver connection lifecycle, readiness probe and pool-size validation.
- Trusted tenant-context guard and asynchronous context propagation.
- Tenant-scoped MongoDB collection boundary with scoped CRUD/query operations, immutable tenant ownership and ClientSession propagation.
- Authentication guard and replaceable trusted credential resolver boundary; default resolver fails closed.
- Route-level RBAC and service-level ABAC primitives.
- Versioned migration registry/runner, migration locking and checksum validation.
- Tenant registry, transactional outbox, academic calendar and academic organization schema migrations.
- Replica-set/sharded-topology check and transaction/session wrapper.
- Transactional outbox writer, lease-based dispatcher, retry and dead-letter handling.
- Initial tenant academic organization and calendar/term APIs with validation and focused tests.
- Node test suites for tenant context, authentication, authorization, transaction boundary, outbox writing and academic validation.

### Not accepted as complete

- Production identity provider, session lifecycle, MFA enrollment/challenge/recovery and complete privileged-access controls.
- Full domain-wide tenant repository adoption and end-to-end cross-tenant integration proof.
- Live replica-set integration, production migration execution and restore testing.
- Production event transport, scheduled worker, consumer idempotency and replay tooling.
- Complete academic and learning business workflows.
- Full approved-interface implementation and accessibility acceptance.
- Durable offline synchronization, Device SDK, production deployment, observability, backup and disaster recovery.

## 4. CI and pull-request gate snapshot

At this refresh, 16 pull requests are open: #1–#5, #8–#9 and #18–#26. No pull request was merged during this audit refresh.

- PRs #19–#25: latest observed workspace CI, CodeQL and required governance checks passed; Dependency Review failed because GitHub Dependency Graph is disabled.
- PR #26: workspace CI and required governance passed; CodeQL was still running at the last observation; Dependency Review failed for the same repository-setting reason.
- PR #18: workspace CI, CodeQL and governance passed; Dependency Review failed. Its base SHA (`8ee996eefab3937429387d44555c66acc91c3132`) is older than current `main`, so it requires an up-to-date merge-base review before it can be considered.
- PRs #1–#5 and #8–#9: non-draft dependency-update proposals; the observed required checks pass except Dependency Review, which fails because Dependency Graph is disabled. Their base SHAs are older than current `main`; assess compatibility and refresh each branch before merge.

PR #18 contains the reproducible pnpm lockfile/frozen-install proposal; it is not yet on `main`. PR #25 reconciles the catalog's six row-level in-progress statuses with its totals. PR #26 adds tests for asynchronous tenant-context propagation. Both documentation/status changes remain pending review and merge.

No PR with a failing or pending required check is eligible for merge. A passing subset of checks does not override a failed required security check.

PR #13, an earlier lockfile proposal, was superseded and closed. PR #14, a parallel documentation reconciliation, was superseded by main-branch documentation updates and is closed without merging. Its audit evidence has been consolidated into this document.

## 5. Blockers and owner-side actions

1. Enable GitHub Dependency Graph under repository Settings → Code security and analysis. The available connected GitHub actions do not expose this repository security-setting mutation.
2. Re-run Dependency Review for affected pull requests after enabling Dependency Graph. Do not bypass the security gate.
3. Refresh/rebase legacy PR branches against current `main`, especially #18 and #1–#5/#8–#9, then re-run all required checks.
4. Complete PR #18 review and merge only after every required check passes, the branch is current and GitHub reports it mergeable.
5. After the lockfile PR merges, confirm `pnpm install --frozen-lockfile` remains enforced in CI.
6. Verify `main` branch protection/ruleset and required checks in repository settings; the integration cannot confirm the active ruleset.
7. Complete live MongoDB replica-set integration and migration/restore verification before production acceptance.

## 6. Next implementation sequence

1. Complete lockfile and workspace CI gates.
2. Complete trusted tenant context and prove tenant isolation across HTTP, background jobs, events, reports and exports.
3. Implement production identity/session provider integration, RBAC/ABAC policy coverage, MFA and privileged access.
4. Complete MongoDB schema/index conventions, migration fencing, transaction boundaries and integration tests.
5. Complete outbox transport, worker scheduling, consumer idempotency, dead-letter operations and observability.
6. Deliver the first complete academic/learning vertical slice against the 91-module catalog.
7. Implement MAC and MAD on shared platform services, authorization and audit foundations, preserving their distinct control-plane and operational-visibility roles.
8. Continue integrations, offline synchronization, Device SDK, deployment, backup and operational readiness.

## 7. Architecture and interface preservation

No architecture or interface redesign is proposed by this audit. Preserve the approved React/TypeScript/Vite/Tailwind, NestJS/Fastify and MongoDB-native foundations; multi-tenant security model; approved interface direction; MAC as platform control/configuration; MAD as operational visibility; and MAC-managed isolated synthetic demo data with no automatic production seeding.

## 8. Subsequent implementation evidence in review

- PR #25 corrects the module catalog totals from five to six in-progress modules, matching the six row-level statuses and roadmap; the change is not yet merged.
- PR #26 adds asynchronous tenant-context interceptor tests for Promise continuations, concurrent tenant-bound Observable subscriptions, context non-leakage and public/infrastructure requests. Workspace CI and governance passed at the last observation; CodeQL was still running; Dependency Review failed. These tests do not implement background workers or prove production identity integration.

## 9. Verification limitations

This audit refresh used the connected GitHub repository and file/check metadata as observed on 2026-12-03. Check states are point-in-time observations and must be refreshed before any merge decision. It did not connect to a production MongoDB deployment, run production migrations, deploy services or validate external identity/payment/hosting providers. GitHub workflow results are recorded only at their observed statuses. This document is a repository evidence snapshot, not a production security certification.
