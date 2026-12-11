# Recovered repository source inventory and safe-port plan

**Review date:** 2026-12-11  
**Repositories reviewed:** [developulms/ulms](https://github.com/developulms/ulms) (current integration target) and [helloinnovators4/ulms](https://github.com/helloinnovators4/ulms) (recovered source repository).  
**Purpose:** Record verified source deltas and prevent loss of recovered implementation while preserving the current repository's stronger tenant-context and MongoDB boundaries.

## Executive finding

The repositories are related ULMS codebases, not interchangeable snapshots. The recovered repository contains valuable academic Gradebook, student results, MAC/MAD and shared UI implementation work. The current repository has a newer modular platform foundation, a 91-row atomic module catalogue, and a distinct tenant-context/MongoDB service architecture. The safe consolidation strategy is **selective re-platforming with contract and acceptance-test preservation**, not wholesale directory copying.

## Verified repository shape

| Area | Recovered `helloinnovators4/ulms` | Current `developulms/ulms` |
|---|---|---|
| Root application layout | `apps/api`, `apps/web`, `DOCS`, scripts | `services/api`, `apps/web`, packages, tests, infra, `docs`, tooling |
| Package manager baseline | pnpm 9.15.0; Node >=20.19 | pnpm 10.17.1; Node >=22 |
| API source layout | `apps/api/src` with academic, database, security | `services/api/src` with academic, authentication, authorization, database, events, system-workers, tenancy |
| Frontend | React/Vite workspace shell and specialized workspaces | React/Vite shell, module catalogue, domain workspaces, dedicated academic calendar/organization workflows |
| Documentation | Uppercase `DOCS/`, numbered DOC specifications and phase records | Lowercase `docs/` organized by architecture, governance, modules, roadmap, quality, recovery, testing and other areas |

The different paths, package baselines, dependency graphs and service abstractions mean source files cannot be assumed to be drop-in compatible.

## Recovered implementation assets identified

### Academic Gradebook and results

The recovered repository contains:
- `apps/api/src/academic/gradebook.controller.ts`
- `apps/api/src/academic/gradebook.service.ts` (approximately 62 KB at review)
- `apps/api/src/academic/gradebook.types.ts`
- `apps/api/src/academic/course-result-release.types.ts`
- Gradebook service and course-result-release tests
- `apps/web/src/GradebookWorkspace.tsx` and its tests
- `apps/web/src/StudentReleasedResultsWorkspace.tsx` and its tests
- Database migration `apps/api/src/database/migrations/academic-gradebook-20261130.ts`

The recovered service describes assessment lifecycle, enrolment roster and identity projection, grading schemes, score entry, immutable result snapshots, student identity links, result release and release-history integrity. Its documentation includes phases 43–98, including replica-set transaction, audit rollback, concurrency, retry and tenant-boundary work.

**Current-repository gap confirmed by directory inspection:** `services/api/src/academic` contains calendar and organization services/controllers but no Gradebook controller/service/types; `apps/web/src` has no Gradebook workspace component. The current 91-module catalogue therefore correctly still treats the gradebook and related record workflows as planned rather than complete.

### MAC, MAD and platform governance

The recovered frontend contains:
- `MacDemoDataConsole.tsx` and tests
- `MacAuthorizationPolicyConsole.tsx` and tests
- `MacPlatformAuditConsole.tsx`
- `MadOperationsOverview.tsx` and tests
- `TenantDemoFixtureConsumer.tsx` and tests
- `WorkspaceNavigation.tsx`
- Shared accessible primitives in `ui/Primitives.tsx`

The recovered demo-data console uses explicit approval requests and a second-administrator decision before executing create/enable/disable/hide/unhide/remove operations. Its API contract is under `/api/platform/mac/demo-data`.

**Current-repository gap confirmed by source inspection:** MAC and MAD have dedicated navigation and explanatory descriptions, but the current `Governance` view labels its control/observability domains **Not connected** and states that their APIs/telemetry are required. It does not yet provide the recovered operational consoles or connected control-plane APIs. This is an explicit incomplete foundation, not a live implementation.

### Shared frontend and PWA assets

The recovered frontend also contains:
- `WorkspaceNavigation.tsx` with 38 workspace destinations
- `PlannedWorkspace.tsx`
- `PwaUpdatePrompt.tsx`
- `ui/Primitives.tsx` with page headers, section cards, metric cards, feedback panels, data tables, form fields and accessible tabs
- OIDC session provider and tests
- Workspace and student-results tests

The current frontend already has its own responsive shell, navigation, module catalogue, domain workspaces, authentication client and substantial academic calendar/organization workflows. Recovered UI components should be adapted to current tokens, routing, authentication and API contracts rather than replacing the current shell wholesale.

## Architecture and security compatibility gate

The recovered Gradebook service imports the older `MongoDatabaseService`, `TenantDocument`, `AuthorizationService`, `TenantRequestContext` and `AuditEventService` abstractions. The current API instead uses `MongoService`, `TenantContextService`, tenant-scoped Mongo collection factories/wrappers, current authentication/authorization modules and the outbox foundation.

Therefore:
1. Do not copy the recovered Gradebook service or controller unchanged.
2. Preserve domain invariants and test scenarios, but re-implement persistence and authorization using the current tenant-context and MongoDB boundaries.
3. Preserve tenant scoping on every read, write, cursor, aggregation and transaction.
4. Couple business writes and required audit/outbox evidence atomically where the current architecture requires it.
5. Keep migrations explicit, versioned and compatible with the current migration runner.
6. Port tests as executable acceptance requirements; do not mark a feature complete merely because source or a UI screen was copied.
7. Do not import old OIDC, secret, environment or deployment assumptions without reviewing current security policy.

## Scope counts — keep separate

The current source catalogue contains **91 atomic modules**: **7 In progress**, **84 Planned** after the initial Gradebook assessment API slice was recorded under LRN-005 (PR #175). At this point, no catalogue row is marked fully complete or verified. These are catalogue statuses, not a count of individual commits, phases, screens or tests.

The recovered-repository legacy register separately records **32 specified items: 7 foundation-only and 25 not started, with 0 marked complete**. The 32 legacy entries and 91 atomic modules are different counting systems. The approved stable-ID crosswalk between them remains outstanding. Do not add these counts together, substitute one for the other, or infer module completion from a legacy phase marked merged.

The recovered navigation contains **38 workspace destinations**. Workspaces are UI entry points and are not atomic modules.

## Prioritized safe-port backlog

| Priority | Workstream | Required next implementation | Acceptance evidence before status changes |
|---|---|---|---|
| P0 | Gradebook API | Re-platform recovered assessment, roster, scoring, moderation, grading scheme and result-snapshot contracts onto current API modules | API contract tests; tenant-crossing negative tests; real replica-set transaction and rollback tests; audit/outbox atomicity |
| P0 | Gradebook UI | Adapt Gradebook workspace to current auth/session, tenant selection, API client, design tokens and routes | Component tests, accessibility checks, authenticated API integration and no fabricated records |
| P0 | Student results | Adapt released-results and history experiences, preserving identity binding and release-chain semantics | Student self-service authorization tests, tenant isolation, pagination and release integrity checks |
| P0 | MAC control plane | Re-platform privileged policy, audit and demo-data workflows; preserve second-person approval and non-production-only constraints | Privileged authorization, MFA/step-up, approval separation, immutable audit, isolated fixture and destructive-operation tests |
| P1 | MAD observability | Connect read-only dashboard to real health, tenant, service, worker, resource, finance and alert telemetry | Provenance/freshness, access control, no fabricated metrics, operational integration tests |
| P1 | Shared UI | Port accessible shared primitives selectively and standardize all workspaces on the approved modular/card/tab design | Responsive visual checks, keyboard/screen-reader tests, consistent navigation |
| P1 | PWA/offline | Reconcile service worker, update prompt, IndexedDB and sync behavior with current tenant/user cache boundaries | Offline, expiry, logout, tenant-switch, revocation and conflict tests |
| P1 | Documentation | Reconcile recovered numbered DOC specifications and phase evidence into canonical lowercase `docs/` paths | Complete source inventory, stable-ID crosswalk, preserved source links, explicit implemented/foundation/planned/verified status |

## Immediate implementation guardrails

- Keep `developulms/ulms` as the current integration target unless a separately reviewed decision changes it.
- Keep `helloinnovators4/ulms` intact as the recovered source of record; do not delete, rewrite or force-push it during reconciliation.
- Retain source provenance in every ported feature and document intentional deviations.
- Preserve the approved ULMS visual direction and MAC/MAD distinction.
- Keep environment secrets out of source, logs, documentation and frontend bundles. MAC may manage approved configuration references and synchronization workflows, but secret values must remain in approved secret stores.
- Use only isolated synthetic TEST/SANDBOX data; never seed production.
- Update the atomic catalogue only after implementation and acceptance evidence exist.

## Evidence reviewed

- Recovered root and source directories: `apps/api`, `apps/web`, `DOCS`.
- Current root and source directories: `services/api`, `apps/web`, `docs`, `packages`, `tests`, `infra`.
- Recovered Gradebook controller/service/types, service tests, Gradebook workspace and tests, student released-results workspace and tests.
- Recovered MAC demo-data, authorization-policy and platform-audit consoles; MAD operations overview; workspace navigation; shared UI primitives; PWA update prompt.
- Current `apps/web/src/App.tsx`, `DomainWorkspace.tsx`, `module-catalog-data.ts`, `services/api/src/app.module.ts`, `services/api/src/academic`, `services/api/src/tenancy/tenant-context.service.ts` and `services/api/src/database/mongo.service.ts`.
- Current `docs/modules/catalog.md` and `docs/modules/repository-workspace-crosswalk.md`.

This inventory is a verified source-delta record and implementation plan. It does not claim that any of the listed recovered work has already been ported into the current repository.
