# ULMS module register

This is the source of truth for atomic module execution status. Workstreams are not modules; do not report their count as the total module count.

## Required module record
Stable ID; name; domain; owner; purpose/workflows; dependencies; data ownership and tenant scope; authorization; API/events; UI surfaces; acceptance criteria; required tests; documentation/operations; status; evidence; risks; review revision.

## Atomic module baseline

The initial atomic inventory is maintained in [catalog.md](catalog.md): 91 modules across 16 product-domain groupings. The repository-foundation workstream is tracked separately and is not counted as a product module. At this baseline: 6 in progress, 85 planned/not started, 0 fully implemented, 0 verified and 91 remaining (including in-progress work). These are planning-scope counts and must change only with documented catalog revisions and evidence.

## Initial workstreams

| ID | Workstream | Status |
|---|---|---|
| WS-01 | Repository foundation and engineering governance | In progress |
| WS-02 | Identity and access management | In progress |
| WS-03 | Tenant and platform core | In progress |
| WS-04 | Academic core | In progress |
| WS-05 | Learning operations | Planned |
| WS-06 | Grades, results and academic records | Planned |
| WS-07 | Transcript management | Planned |
| WS-08 | Staff and faculty | Planned |
| WS-09 | Finance | Planned |
| WS-10 | Library | Planned |
| WS-11 | Communication and notices | Planned |
| WS-12 | MAC | Planned |
| WS-13 | MAD | Planned |
| WS-14 | Integrations and orchestration | In progress |
| WS-15 | Developer APIs and SDKs | Planned |
| WS-16 | Offline, synchronization and Device SDK | Planned |
| WS-17 | Operations and observability | Planned |

## Foundation components (not product-module completion)

| Component | Status | Evidence |
|---|---|---|
| Repository governance baseline | In progress | Root policy and docs committed |
| React/Vite/Tailwind/PWA shell | In progress | Responsive grouped workspace navigation, multi-card overview, activity/workspace tabs, API-backed calendar/organization screens and explicit backend-dependent states in `apps/web`; Vite PWA build foundation reused |
| NestJS/Fastify API shell | In progress | `services/api` scaffold |
| OpenAPI bootstrap and liveness route | In progress | API bootstrap and health controller |
| Academic organization hierarchy API | In progress | Tenant-scoped campus/faculty/school/department hierarchy with validated create, inline name update, permission-guarded leaf-only soft archival, parent-first restoration and transactional subtree reparenting; optimistic concurrency, active-child/active-parent safeguards, cycle/depth validation, descendant ancestry recalculation, parent-version serialization, transactional outbox events and live replica-set tenant-isolation tests committed. Archived-record browsing and parent-first restore UI are implemented; reparenting UI exposes constrained Move controls for active faculties, schools and departments. PRs #94–#103 deliver the API/UI lifecycle increments; full lifecycle acceptance, production operational evidence, historical effective dates and institutional policy rules remain outstanding |
| Academic calendar and term API | In progress | Tenant-scoped create/list/read/publish service, bounded validation, migration 0003 and transactional outbox events committed; PR #79 adds frontend list/create/publish integration, PR #84 adds controlled draft term editing, PR #110 adds strict optimistic concurrency to prevent stale term replacements, and PR #115 adds draft metadata editing with term-boundary revalidation and the matching frontend editor. PR #124 adds permission-guarded published-calendar archive (blocked while any term is active) and reopen of previously published calendars. PR #127 adds permission-guarded scheduled-term activation (one active term at a time) and active-term completion. These transitions use version tokens, transactional outbox events and frontend actions. PR #130 adds immutable snapshots and tenant-scoped cursor-paginated history reads for create, metadata/term updates, term activation/completion, publish, archive and reopen. The read-only history viewer is included; restore from history, term cancellation/rollback, broader institutional rules and full acceptance remain outstanding (PR #130 pending exact-head checks and merge). |
| MongoDB connection lifecycle | In progress | Managed connection and readiness probe scaffold committed |
| Tenant-scoped MongoDB repository boundary | In progress | Scoped CRUD/aggregation helper, immutable tenant ownership and session propagation committed |
| Versioned migrations and index governance | In progress | Locked checksum-verified migration runner and initial tenant registry migration committed |
| Replica-set transaction boundary | In progress | Topology verification and session wrapper committed; live replica-set integration tests pending |
| Credential resolver and authentication guard | In progress | Bearer credential boundary committed; default resolver rejects until a real provider is configured |
| RBAC/ABAC enforcement primitives | In progress | Route permission/role guard and service-level tenant-aware policy evaluator committed; integration pending |
| MFA enrollment and challenge | Planned | Requirements only; trusted MFA assertion contract defined |
| Tenant context enforcement primitives | In progress | Global guards, async context propagation, tenant-scoped repository and negative unit tests committed; full integration verification pending |
| Transactional outbox and durable events | In progress | Transaction-bound writer, atomic lease repository, retry/dead-letter dispatcher and collection migration committed; transport and worker scheduling pending |
| Offline durable synchronization | Planned | PWA configuration only |

Atomic module decomposition baseline v0.1.0 is now recorded in [catalog.md](catalog.md). Current catalog counts: 91 total; 6 in progress; 0 fully implemented; 0 verified; 85 planned/not started; 91 remaining including in-progress. Expand the catalog through documented scope revisions as additional requirements are confirmed.
