# Frontend reuse assessment and implementation gap audit — Phase 162

**Date:** 2026-12-12  
**Repository:** https://github.com/developulms/ulms  
**Base:** `main` at `8540a1179e964d4a6b2707757f3a182dcb844f5a`  
**Purpose:** turn open-source research and the current repository inventory into a safe, executable frontend delivery plan.

## 1. Verified repository baseline

The GitHub tree and current main-branch check runs were inspected for this phase.

- Repository tree: 537 tracked paths.
- Frontend source/test tree: 156 paths.
- TypeScript/TSX frontend components: 26.
- Frontend test files: 50.
- Documentation tree: 118 files.
- Canonical module catalogue: 91 records across 16 workstreams.
- Current catalogue labels: 11 In progress and 80 Planned. These labels are not acceptance evidence.
- Existing application already contains role workspaces, academic administration, admissions, curriculum, course offerings, enrolment, Gradebook, student registration/results, MAC and MAD.
- Main-branch checks at inspection: TypeScript/JavaScript analysis, required governance documents, and workspace install/typecheck/build all completed successfully.

The source of truth for module inventory remains `apps/web/src/module-catalog-data.ts`; the detailed capability boundary remains `docs/frontend/91-module-frontend-coverage-matrix.md`.

## 2. Open-source research and decisions

### 2.1 Coligo — university-management frontend reference

- Repository: https://github.com/aamirali65/coligo-university-management-system
- README: https://github.com/aamirali65/coligo-university-management-system#readme
- License: MIT, as declared by its repository README and LICENSE file. Re-check the exact revision and included assets before copying any file.
- Stack: React, TypeScript, Vite, Tailwind; its README describes five role portals and academic workflows including weighted assessments, attendance, result approval/publication, timetable conflict checks, and reporting.
- Useful patterns to study: role-oriented page composition, reusable data tables, form validation, clear empty/loading/error states, assessment workflows, and consistent page-level service boundaries.
- Critical limitation: the project explicitly describes itself as a frontend-only demonstration. Its authentication is simulated, role checks are client-side, and its seeded records are persisted in browser localStorage. Those mechanisms are not suitable for ULMS production and must not be copied into ULMS.
- Decision: use as a workflow and interaction reference; do not transplant its mock database, demo credentials, simulated authentication, localStorage persistence, or unverified domain rules. Any direct component reuse requires a pinned commit, file-level attribution, license/asset review, security review, ULMS design adaptation and tests.

### 2.2 Open edX — modular learning frontend reference

- Platform overview: https://docs.openedx.org/en/latest/developers/concepts/platform_overview.html
- Frontend platform: https://github.com/openedx/frontend-platform
- Frontend composability reference: https://github.com/openedx/frontend-base
- Relevant patterns: bounded React application areas, shared authenticated API/configuration/logging/analytics/internationalization services, and explicit extension points.
- Decision: adopt architectural patterns for modular boundaries and shared frontend services. Do not import Open edX's Django/Python platform or assume its service contracts fit ULMS NestJS/Fastify/MongoDB APIs.

### 2.3 shadcn/ui — composable UI primitives

- Repository: https://github.com/shadcn-ui/ui
- License: MIT (verify exact revision and all included assets before reuse).
- Relevant patterns: accessible composable controls, dialogs, menus, tabs, forms, data tables and keyboard interaction.
- Decision: selectively adapt individual primitives where they close a demonstrated accessibility or usability gap. Preserve ULMS's approved design system and existing React 19 / Vite 6 / Tailwind 4 toolchain; do not replace the interface wholesale or introduce a second component framework without a concrete need.

### 2.4 Reuse gate — mandatory for every imported source

Before any external code is committed, record:

1. Canonical source URL, exact commit/tag, retrieval date and exact file paths.
2. SPDX license and applicable notices for source, icons, fonts, images and other assets.
3. Dependency impact, maintenance status and known security advisories.
4. Accessibility and keyboard behavior.
5. Adaptation to ULMS design tokens, React/TypeScript/Vite/Tailwind versions and shared API client.
6. Tenant context, authorization, data minimization, audit, concurrency and error-state compatibility.
7. New automated tests and attribution/NOTICE updates.

A public GitHub repository is not automatically licensed for reuse. If no explicit license is present, do not copy code. Do not copy secrets, demo credentials, production data or untrusted generated code.

## 3. Functional coverage: what exists versus what is still missing

### Existing API-backed slices to preserve and extend

- Authentication/session and institution selection foundation.
- Academic calendar and versioned calendar-policy lifecycle, term dependencies and history.
- Academic organization hierarchy and lifecycle.
- Institutional resource registry.
- Programme curriculum, course catalogue and course-offering lifecycle.
- Admissions intake/application and review.
- Registrar-controlled enrolment and authenticated student self-service registration/withdrawal.
- Gradebook assessment setup, authorized roster and identity projection, revision-protected draft score entry, immutable result snapshots and governed release/history slices.
- Student released-results history.
- Dedicated MAC/MAD interfaces and selected governance capabilities.

These are bounded slices, not completed catalogue modules.

### Important remaining gaps

The existing coverage matrix and frontend implementation-status document explicitly identify unimplemented or incomplete capabilities. Priorities include:

- Gradebook submission, independent moderation, approval, final calculation, progression integration, result supersession/revocation lifecycle completeness and certified transcript issuance.
- Admissions decision acceptance and the secure applicant-to-student identity/provisioning-to-enrolment hand-off.
- Learning course spaces, versioned content, activities, assignment authoring/submission, feedback and progress.
- Timetabling, room/staff/cohort conflict handling and attendance.
- Finance fee schedules, student ledger, invoices, payment intents, provider callbacks, reconciliation, refunds and waivers.
- Library catalogue, circulation, holds and digital resource access.
- Communications, notification preferences, audience/consent controls and delivery evidence.
- Student support/case management, research administration, quality/accreditation, facilities/assets, reporting/analytics and records management.
- Identity lifecycle, production identity-provider configuration, MFA/step-up UX, recovery, privileged access and tenant lifecycle.
- MAC environment/configuration control plane, approved Vercel synchronization, platform integration/hosting governance and safe demo-data operations.
- MAD measured telemetry, freshness/provenance and operational alerting.
- Durable offline data scopes, IndexedDB persistence, synchronization, conflict resolution, device registration/revocation and Device SDK.

No missing capability may be represented as operational through fake records, local-only mutations, invented endpoints or success-only UI.

## 4. Prioritised vertical-slice execution order

The shortest safe route is to finish end-to-end business slices rather than create disconnected pages.

| Order | Delivery slice | Required completion evidence |
|---|---|---|
| 1 | Student registration + withdrawal | Eligibility, duplicate/concurrency protection, history, API integration, permission and replica-set tests |
| 2 | Admissions-to-student hand-off | Accepted decision, identity linking, student provisioning, programme assignment, enrolment and audit |
| 3 | Gradebook lifecycle | Submission, moderation, approval, calculation, immutable release and transcript/progression consumer |
| 4 | Learning workspace | Course access, content versioning, activities, assignments, submission, feedback and progress |
| 5 | Timetable and attendance | Conflict validation, authorized schedule views, attendance capture and audit |
| 6 | Finance | Ledger, fees, invoices, provider-backed payments, reconciliation, refund/waiver controls |
| 7 | Library and communications | Catalogue/circulation and consent-aware audience/delivery workflows |
| 8 | Institutional services | Student support, research, quality, facilities, records and reporting |
| 9 | MAC/MAD and identity | Privileged policy, MFA, environment control, tenant lifecycle, telemetry and alerting |
| 10 | Offline/device | Trusted device lifecycle, approved data scope, durable sync and conflict resolution |

For each slice, complete the real backend API and authorization contract where absent, then the frontend workspace, typed response validation, loading/empty/error/unauthorized states, retry/idempotency and concurrency behavior, audit/outbox evidence, automated tests, responsive/accessibility checks and documentation in the same PR.

## 5. Definition of done

A workspace is not complete because it has a route or attractive dashboard. A module is only **verified** when all applicable criteria pass:

- Correct role, tenant and resource scoping; backend authorization is authoritative.
- Real API contracts exist and are called by the frontend.
- Inputs and API responses are validated; sensitive data is minimized.
- Mutations handle concurrency, idempotency, retries and partial failure where applicable.
- Loading, empty, stale, offline, unauthorized and error states are safe and accessible.
- Audit/event/outbox behavior is verified for governed mutations.
- Unit/contract, backend, MongoDB replica-set HTTP integration and browser end-to-end tests pass as applicable.
- Responsive layout, keyboard access and PWA behavior are tested.
- The 91-module matrix, implementation status and roadmap are updated in the same change.
- Required exact-head CI, CodeQL, dependency review and governance checks pass before merge.

Keep Planned, In Progress, Implemented-but-unverified and Verified distinct. Do not infer completion from file counts or route coverage.

## 6. Next engineering actions

1. Keep the 91-module catalogue as the canonical scope; reconcile every module with API, UI, test and acceptance evidence.
2. Inspect the recovered `helloinnovators4/ulms` repository against current `developulms/ulms` and preserve unique requirements and implementation without overwriting newer fixes.
3. Continue the admissions-to-student hand-off and Gradebook lifecycle as the next high-value end-to-end slices.
4. Build missing learning, timetable, finance, library, communications and institutional workflows only against authoritative service contracts.
5. Maintain MAC/MAD, MongoDB-native tenant isolation and the approved interface direction as non-negotiable architecture constraints.

## 7. References

- Coligo repository and README: https://github.com/aamirali65/coligo-university-management-system
- Open edX platform overview: https://docs.openedx.org/en/latest/developers/concepts/platform_overview.html
- Open edX frontend platform: https://github.com/openedx/frontend-platform
- Open edX frontend composability: https://github.com/openedx/frontend-base
- shadcn/ui: https://github.com/shadcn-ui/ui
- GitHub licensing guidance: https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/licensing-a-repository
- ULMS module inventory: `apps/web/src/module-catalog-data.ts`
- ULMS coverage matrix: `docs/frontend/91-module-frontend-coverage-matrix.md`
- ULMS implementation status: `docs/interface/frontend-implementation-status.md`


## 8. Recovered-repository reconciliation evidence — Phase 162

A recursive Git tree comparison was performed between:

- Current repository `developulms/ulms`, `main` tree `8540a1179e964d4a6b2707757f3a182dcb844f5a`.
- Recovered repository `helloinnovators4/ulms`, `main` tree `5b2d5eefdd3fe52c89bf89f2b0048d245ad63b11`.

### Inventory findings

- Current repository tree: 537 paths.
- Recovered repository tree: 392 paths.
- 355 recovered paths do not have an identical path in the current repository.
- 500 current paths do not have an identical path in the recovered repository.
- 35 paths have the same path but different blob SHAs.
- Recovered tree contains 157 paths under `apps/api/`; the current tree contains 218 paths under `services/api/` and no `apps/api/` directory.
- Comparing the old `apps/api/` subtree to the current `services/api/` subtree by relative path yields 157 old paths, 12 matching relative paths, and 145 old paths with no identical relative path. The path migration and code evolution mean this is a triage signal, not proof that 145 capabilities are absent.
- The recovered repository has 13 web paths with no identical path in current `apps/web/`, including `PlannedWorkspace.tsx`, `WorkspaceNavigation.tsx`, `auth/OidcSessionProvider.tsx`, and additional component tests.
- The recovered repository contains 179 unique paths under `DOCS/`, including historical frontend phases 99–104, platform/security phases, requirement traceability, module delivery registers, visual architecture documentation and a recovered-repository reconciliation report.

### Mandatory reconciliation decision

Do not bulk-copy the old `apps/api/` subtree into the current repository. The current backend is under `services/api/`, and overlapping files have evolved. Instead:

1. Inventory the recovered backend by domain and compare semantic behavior against current `services/api/` controllers, services, migrations and tests.
2. Map each old migration to current numbered migrations and confirm whether its data/index/validator effect is present; never replay or rename migrations based only on filenames.
3. Review the 145 unmatched old backend paths individually for unique security controls, migration safeguards, integration tests, runtime configuration and platform governance capabilities.
4. Review the 13 unmatched old web paths for unique behavior and test coverage; preserve useful behavior while adapting to the current React 19/Vite/Tailwind 4 application.
5. Extract and index the 179 unique recovered documentation files, deduplicate superseded phases, and preserve unique requirements, diagrams, decisions and acceptance evidence under the current `docs/` hierarchy.
6. Compare the 35 same-path/different-blob files as diffs before deciding which behavior is authoritative.
7. Update the 91-module matrix and source-to-requirement traceability register from this evidence. No historical requirement is dropped merely because its old file path differs.

The full reconciliation is still **in progress**. These tree counts do not prove semantic parity or identify which unmatched code is still needed. The next engineering phase must produce a per-domain/per-file disposition register (retain, port, superseded, duplicate, obsolete-with-evidence, or unresolved) before any broad merge.

