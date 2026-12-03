# ULMS repository audit — 2026-12-03

**Repository:** [developulms/ulms](https://github.com/developulms/ulms)  
**Default branch:** `main`  
**Observed main commit at this audit refresh:** `eeb3f1cf920dde5a4412191c4d51f4d83d90bf0d`  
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

The latest observed `main` commit is `eeb3f1cf920dde5a4412191c4d51f4d83d90bf0d`; its ULMS continuous integration, CodeQL and repository-governance workflows all completed successfully.

Open implementation PRs #19 (tenant update-boundary hardening), #20 (academic organization service tests) and #21 (outbox dispatcher tests) each have passing CI, CodeQL and repository-governance runs, but each has a failing Dependency Review run. The current PR #21 job log explicitly reports that Dependency Review is unsupported because GitHub Dependency Graph is disabled.

PR #18 (reproducible pnpm lockfile/frozen CI) and dependency-update PRs #1–#5 and #8–#9 also remain open and require fresh check review after Dependency Graph is enabled. Do not infer merge eligibility from earlier check snapshots. No PR with a failing or pending required check is eligible for autonomous merge.

PR #13, an earlier lockfile proposal, was superseded and closed. PR #14, a parallel documentation reconciliation, was superseded by main-branch documentation updates and is closed without merging. Its audit evidence has been consolidated into this document.

## 5. Blockers and owner-side actions

1. Enable GitHub Dependency Graph under repository Settings → Code security and analysis. The available connected GitHub actions do not expose this repository security-setting mutation.
2. Re-run Dependency Review for all affected open pull requests after enabling Dependency Graph. Do not bypass the security gate.
3. Re-evaluate PRs #18–#21 and dependency-update PRs #1–#5 and #8–#9; merge only individually eligible, non-draft PRs after every required check passes and the branch is mergeable.
4. Confirm the frozen-install change proposed by PR #18 is merged and enforced on `main` before treating lockfile governance as complete.
5. Verify `main` branch protection/ruleset and required checks in repository settings; the integration cannot confirm the active ruleset.
6. Complete live MongoDB replica-set integration and migration/restore verification before production acceptance.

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

## 8. Verification limitations

This audit used the connected GitHub repository and file/check metadata. It did not connect to a production MongoDB deployment, run production migrations, deploy services or validate external identity/payment/hosting providers. GitHub workflow results are recorded only at their observed statuses. This document is a repository evidence snapshot, not a production security certification.
