# Frontend source-repository reconciliation inventory

**Reviewed:** 2026-12-19  
**Primary implementation target:** `developulms/ulms` (`main`)  
**Comparison source:** `helloinnovators4/ulms` (`main`)

## Purpose and safety rule

The two repositories are accessible and contain materially different application histories. This inventory records directly inspected evidence so reconciliation can proceed file-by-file. It is not a declaration that either repository is complete, production-ready, or the sole source of truth for every feature.

**Do not copy an entire tree, replace the primary application, or overwrite newer implementation with older files.** For every candidate migration, compare behavior, API contracts, authorization, tenant context, tests, and deployment configuration before porting it.

## Directly observed differences

| Concern | `developulms/ulms` | `helloinnovators4/ulms` | Reconciliation action |
|---|---|---|---|
| Frontend application | `apps/web/src/App.tsx` imports dedicated workspaces including admissions, enrollment, learning, curriculum, course offerings, student enrollment, released results, notifications, activity, MAC/MAD and device/hosting surfaces. | `apps/web/src/App.tsx` uses `WorkspaceNavigation` and a `PlannedWorkspace` fallback alongside MAC/MAD, Gradebook and released-results workspaces. | Treat the primary repository's newer workspace composition as the current integration baseline; inspect older dedicated components individually for unique behavior not already represented. |
| Module coverage | `apps/web/src/module-catalog-data.ts` defines the 91-module catalogue; `DomainWorkspace.tsx` provides honest planned-workspace scope/configuration for non-operational slices. | The inspected application entry point does not show the same 91-module catalogue integration. | Preserve the 91-module register and do not infer module completion from route/navigation coverage. |
| Frontend authentication | The primary app imports `auth-client`, uses bearer-token session helpers and tenant switching, and passes authenticated request functions into domain workspaces. | The comparison app uses `OidcSessionProvider` and `useOidcSession`. | Compare OIDC lifecycle, refresh/revocation, tenant binding and error handling before migrating any auth code. Avoid parallel session authorities. |
| Runtime/toolchain | Root manifest pins pnpm 10.17.1 and Node.js >=22; web app uses React 19.3.1, Vite 6.4.6 and TypeScript 5.9.3. | Root manifest pins pnpm 9.15.0 and Node.js >=20.19; README describes the older toolchain and migration commands. | Keep the primary toolchain unless a tested compatibility reason requires change. Do not copy old lockfiles or package manifests over it. |
| Documentation layout | Current acceptance register is under `docs/frontend/`. | README points to uppercase `DOCS/` for requirements, architecture, threat model and implementation audit. | Inventory and selectively migrate unique, still-valid requirements and threat-model content into the primary `docs/` tree; preserve provenance and update stale technical assumptions. |
| Acceptance claims | The primary 91-module register explicitly records 0 fully verified modules and says routes do not prove live acceptance. | The inspected README explicitly distinguishes bounded Gradebook/student-results foundations from a complete production-ready tenant application. | Retain conservative acceptance language. Re-validate every claimed capability against current code and live authenticated evidence. |

## Primary-repository frontend evidence

The following files were directly inspected on `developulms/ulms/main`:

- `apps/web/src/App.tsx` — dedicated workspace imports, role navigation, authenticated tenant switcher, notification surface and explicit foundation/readiness labels.
- `apps/web/src/DomainWorkspace.tsx` — domain-specific scope, roles, workflows, records and controls; this is a planned-workspace shell, not a transactional implementation.
- `apps/web/src/AuthenticatedNotificationsWorkspace.tsx` — authenticated inbox, cursor pagination, read state, send-to-inbox flow and tenant/session stale-response guards. Its own UI explicitly does not imply external email/SMS/push delivery.
- `apps/web/src/module-catalog-data.ts` and `docs/frontend/91-module-live-acceptance-register.md` — 91-module traceability and live-acceptance requirements.

## Comparison-repository evidence

The following files were directly inspected on `helloinnovators4/ulms/main`:

- `README.md` — describes bounded Gradebook and released-results capabilities and explicitly says documentation does not imply implementation or production readiness.
- `package.json` — older Node/pnpm and TypeScript toolchain.
- `apps/web/src/App.tsx` — OIDC session provider, navigation and planned-workspace fallback.

This is a targeted inspection, not a complete recursive tree diff. Absence from the inspected files must not be interpreted as proof that a feature does not exist elsewhere in the comparison repository.

## Ordered reconciliation and operationalization plan

1. **Build a path-level inventory:** enumerate both repository trees and compare all frontend source, tests, styles, assets, public files, package manifests, build scripts and deployment configuration.
2. **Map unique capabilities:** for every older-only component, identify its user journey, API endpoints, authorization requirements, tenant/session behavior, tests and dependencies.
3. **Port only verified value:** migrate unique reusable behavior into the primary React/TypeScript application without duplicating session management, weakening tenant boundaries, changing the approved interface direction or reintroducing placeholders.
4. **Complete vertical workflows:** prioritize authenticated student admission-to-enrolment-to-course access; faculty course delivery-to-assessment-to-moderation; student results/transcripts; and MAC-controlled tenant/configuration lifecycle with MAD operational visibility.
5. **Close service integrations:** connect communications to actual provider adapters and durable delivery status; connect finance/payment orchestration, library circulation, reporting, integrations and offline synchronization to their real APIs and event lifecycles.
6. **Prove deployment acceptance:** run exact-head CI, security checks, browser E2E and replica-set integration tests; then verify OIDC login, tenant switching, authorized and denied operations, persistence, audit/outbox, worker delivery and recovery against the deployed environment.
7. **Update the 91-module register only from evidence:** route existence, UI presence, mock data, source-level assertions or successful merge alone never qualify as live acceptance.

## Current acceptance boundary

The inspected primary app and comparison repository provide useful implementation foundations, but this review did not execute either app, access a live OIDC provider, inspect production secrets, exercise a deployed API, or verify a live MongoDB-backed user journey. No live deployment claim is made by this inventory.
