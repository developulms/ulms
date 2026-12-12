# Open-source research and frontend acceleration plan

**Research date:** 2026-12-12 (refreshed after PR #293 merge)  
**Target:** Complete the ULMS frontend and the API-backed workflows it depends on without replacing the approved React/TypeScript/Vite/Tailwind, NestJS/Fastify and MongoDB-native architecture.

## Executive decision

Use mature open-source projects as **implementation references and selectively adopted dependencies**, not as wholesale application replacements. ULMS is a multi-tenant university platform with MAC/MAD governance, trusted tenant context, ABAC/RBAC, audit, transactional workflows, MongoDB replica-set transactions, offline synchronization and a 91-module product catalogue. A donor LMS with a different backend, identity model, database and tenancy model cannot safely be copied into ULMS as a complete application.

The fastest safe path is to:
1. Reuse permissively licensed, framework-compatible UI primitives and libraries where they solve a concrete gap.
2. Reuse domain workflows and acceptance criteria from mature university platforms as research inputs.
3. Keep ULMS-owned typed API contracts, authorization boundaries, tenant context, audit events and transaction semantics.
4. Implement complete vertical slices (screen + API + persistence + authorization + tests + documentation) instead of building decorative screens for endpoints that do not exist.
5. Keep a source and licence register for every adopted dependency or copied code fragment; retain required notices and review transitive dependencies.

## Research shortlist

| Source | Verified project characteristics | Licence finding | ULMS use |
|---|---|---|---|
| [Open edX platform](https://github.com/openedx/openedx-platform) and [frontend-platform](https://github.com/openedx/frontend-platform) | Large education platform; React micro-frontends and shared frontend services for authentication, configuration, logging, analytics and internationalization. The platform backend is primarily Django/Python. | frontend-platform repository declares AGPL-3.0. | Strong architecture and workflow reference. Do not transplant its backend or copy AGPL source into ULMS without an explicit licence decision. Reproduce compatible patterns in ULMS-owned code. |
| [Frappe Education](https://github.com/frappe/education) | Education-management workflows spanning students, admissions, courses, instructors, fees and scheduling; Frappe/ERPNext ecosystem. | Repository identifies GNU GPLv3. | Useful domain/workflow reference. Do not transplant framework-bound code or copy GPL source without an explicit licence decision. |
| [TanStack Table](https://github.com/TanStack/table) | Headless table primitives suitable for complex, sortable, filterable, paginated institutional registers. | GitHub repository metadata reports MIT. | Candidate for dense tables (rosters, finance, records, staff, library) if current ULMS needs justify dependency adoption and keyboard/accessibility behavior is tested. |
| [shadcn/ui](https://github.com/shadcn-ui/ui) | Copy-owned composable React components styled with Tailwind; supports local ownership and adaptation. | GitHub repository metadata reports MIT. | Candidate component patterns, not a replacement design system. Preserve the approved ULMS visual language and audit each copied component. |
| [Radix Primitives](https://github.com/radix-ui/primitives) | Accessible low-level React interaction primitives. | GitHub repository metadata reports MIT. | Candidate for dialogs, menus, tabs, popovers and other interaction primitives where current components have gaps. |
| [React Hook Form](https://github.com/react-hook-form/react-hook-form) | React form state and validation integration. | GitHub repository metadata reports MIT. | Candidate for complex multi-step forms if it materially reduces existing custom form complexity. |
| [Zod](https://github.com/colinhacks/zod) | Runtime schema validation and TypeScript inference. | GitHub repository metadata reports MIT. | Candidate for shared client-side response/input validation; server remains authoritative and tenant/security checks must never be delegated to browser validation. |

**Licence verification note:** The findings above are repository metadata checks made during this research. Recheck the exact tag/commit licence file and all transitive licences before adding or vendoring code. A repository-level licence label is not a substitute for legal review of individual files, assets, fonts or dependencies.

## Current ULMS baseline and immediate gaps

The repository already has a React 19 + TypeScript + Vite + Tailwind 4 web app and a NestJS/Fastify API. The web package currently declares React and React DOM as runtime dependencies; it does not currently declare TanStack Table, shadcn/ui, Radix, React Hook Form or Zod. Do not add a library solely because it is popular: first identify a real gap, compare bundle size and maintenance cost, and add only the smallest useful set.

The 91-module frontend coverage matrix correctly distinguishes navigation from implemented workflows. All modules have catalogue/navigation coverage, but most are not complete functional workflows. MAC and MAD remain required dedicated governance destinations. Existing API-backed slices include authentication/session and tenant selection, academic calendar lifecycle, calendar policy, organization hierarchy, institutional resource registry and partial Gradebook.

### Verified Gradebook gap (high-value next vertical slice)

The current Gradebook workspace already supports offering discovery, assessment setup/opening, enrollment roster and separately authorized identity projection, and draft score entry. The current Gradebook API controller exposes read/list/create/open and draft-score operations. The document `docs/academic/gradebook-workspace.md` still explicitly identifies submission completeness, moderation, grading schemes, result calculations, immutable snapshots, publication/release history and student self-service results as outstanding.

The next Gradebook increment should therefore be a **complete guarded assessment submission/moderation lifecycle**, not a frontend-only fake:
- define the exact state machine and independent permissions for submit, moderate/return, approve and publish;
- validate roster completeness and assessment/score revision consistency server-side;
- enforce optimistic concurrency and offering/assessment lifecycle checks;
- perform state changes, audit/outbox writes and immutable history in MongoDB transactions;
- expose minimal, tenant-scoped API projections and typed frontend contracts;
- connect the existing Gradebook tabs with accessible loading, empty, stale, unauthorized, conflict and success states;
- add service, migration, HTTP replica-set, frontend contract and browser acceptance tests;
- synchronize Gradebook docs and the 91-module evidence/status register.

Do not expose a moderation, results or publication action until its authoritative API exists and passes integration tests.

## Reuse and integration rules

1. **No backend substitution:** retain NestJS/Fastify and MongoDB-native persistence. Do not add a parallel Django, Rails, Frappe, Supabase or PostgreSQL stack.
2. **No tenant identifiers from the browser:** APIs derive tenant and actor from trusted authenticated context. Frontend filters are usability only, never security boundaries.
3. **No fake institutional records:** use explicit empty, unavailable and API-pending states. Synthetic demo data is isolated, non-production and MAC-controlled.
4. **No blind code copying:** prefer package installation from a verified upstream release. If copying a component, record upstream URL, exact commit/tag, file paths, licence, notices, modifications and local owner.
5. **Accessibility is acceptance criteria:** keyboard navigation, focus management, semantic labels, screen-reader announcements, contrast and reduced-motion behavior must be tested.
6. **Offline is not assumed:** writes requiring authoritative transactional decisions must remain online unless an explicit durable offline command/synchronization contract is implemented.
7. **No duplicate design systems:** adapt reusable primitives to the approved ULMS shell; do not introduce a second visual language.
8. **Supply-chain controls:** pin versions, preserve lockfile integrity, run dependency review and security analysis, and check package maintenance/activity before adoption.

## Execution sequence

| Priority | Deliverable | Definition of done |
|---|---|---|
| P0 | Calendar lifecycle UI | Complete: PR #291 merged after exact-head CI, CodeQL, dependency review and governance passed; merge commit 066fc1889f9ef5dd9bb30bd24ceb65b3a2468de1. |
| P1 | Gradebook guarded assessment submission | Complete increment: PR #293 merged after exact-head CI, CodeQL, dependency review and governance passed; merge commit ab75d70fbdaf68dac2097fdda22c6de74e5199e0. Submission requires every active enrollment to have a valid saved score, is bounded to 200 enrollments, uses a transaction/outbox event, and locks subsequent score writes. |
| P2 | Independent Gradebook moderation | Next: reviewer separation, explicit approve/return decisions, revision checks, immutable moderation history, audited/outbox-backed transitions and replica-set tests. |
| P3 | Grading schemes, result calculation and immutable results | Versioned schemes, deterministic weighted calculation, rounding rules, moderation boundary, immutable snapshots and tests. |
| P4 | Controlled results publication and student results history | Explicit approval/release/supersede/revoke permissions, release history, student self-service projections and tests. |
| P5 | Repeat complete vertical slices across the 91-module catalogue | Prioritize transcripts/records, student lifecycle/admissions, staff/faculty, finance, library, communications, learning/timetable/attendance and reporting; each needs real APIs, permissions, audit/outbox, tests and docs. |
| P6 | Complete MAC/MAD, integrations, offline/device and platform-wide acceptance | Platform controls and telemetry are live, privileged actions audited, sync is durable, and production-like acceptance passes. |

## Sources

- Open edX platform overview: https://docs.openedx.org/en/latest/developers/concepts/platform_overview.html
- Open edX frontend platform: https://github.com/openedx/frontend-platform
- Frappe Education: https://github.com/frappe/education
- TanStack Table: https://github.com/TanStack/table
- shadcn/ui: https://github.com/shadcn-ui/ui
- Radix Primitives: https://github.com/radix-ui/primitives
- React Hook Form: https://github.com/react-hook-form/react-hook-form
- Zod: https://github.com/colinhacks/zod
- ULMS current implementation and module evidence: `docs/frontend/91-module-frontend-coverage-matrix.md`, `docs/interface/frontend-implementation-status.md`, `docs/modules/README.md`, `docs/academic/gradebook-workspace.md`, `services/api/src/academic/gradebook.controller.ts`, `services/api/src/academic/gradebook.service.ts`.


## Research refresh and current delivery checkpoint — 2026-12-12

### Completed exact-head delivery increments

- PR #291 — academic calendar scheduled-term cancellation and historical draft restoration. Merged as 066fc1889f9ef5dd9bb30bd24ceb65b3a2468de1 after CI, CodeQL, dependency review and governance passed.
- PR #292 — initial open-source acceleration research. Merged; this strategy and the source register are retained under docs/research/.
- PR #293 — guarded Gradebook assessment submission. Merged as ab75d70fbdaf68dac2097fdda22c6de74e5199e0 after CI, CodeQL, dependency review and governance passed.
- Gradebook is still partial. Independent moderation, rejected-work reopening, grading schemes, deterministic result calculation, immutable result snapshots, controlled publication/revocation and student result history remain open. No module completion count is changed by these partial slices.

### Open-source source and licence register

The detailed source-by-source assessment, licence notes, reuse suitability, adoption risks and ULMS-specific guardrails are maintained in open-source-source-register.md.

Decision summary:
- Prefer MIT-licensed React/TypeScript libraries for narrowly scoped gaps: TanStack Table for dense data grids; Radix for accessible interaction primitives; shadcn/ui as inspectable component source to adapt; React Hook Form for complex forms; Zod for client-boundary validation; react-admin as a CRUD workflow/reference library only after checking its Material UI fit.
- Use Open edX and Frappe Education as domain and architecture references, not as drop-in application sources. Their frameworks and AGPL/GPL licensing create backend and distribution implications.
- Use Moodle as a learning-management workflow reference; its PHP architecture and GPL-3.0 licensing make wholesale frontend/backend transplant a poor fit for the approved ULMS stack.
- No library is approved for blanket installation by this research. Inspect current ULMS needs, peer dependencies, bundle impact, accessibility, security advisories, maintenance and full transitive licences before adding each package.

### Delivery discipline

For speed without rework, prioritize one complete vertical slice at a time: user journey, frontend, authenticated API, trusted tenant context, permission boundary, persistence/migration, transaction/outbox/audit where required, error states, replica-set HTTP tests, browser/accessibility tests, docs and module evidence. Parallelize independent research and non-conflicting domain slices, but do not build multiple disconnected mock screens. The catalogue's 91 modules and 16 workstreams remain the scope baseline; navigation coverage is not functional completion.


## Additional open-source workflow reference

Canvas LMS (Instructure) is added as an AGPL-3.0 learning workflow reference for course delivery, assignments, gradebook and institutional learner/teacher journeys. Its Ruby/Rails application architecture is not a drop-in replacement for ULMS. Frappe Education's repository licence file and app metadata say GNU GPL V3 while the product page badge says AGPL-3.0; treat that conflict as unresolved and do not reuse source pending upstream clarification. See [the source register](open-source-source-register.md).
