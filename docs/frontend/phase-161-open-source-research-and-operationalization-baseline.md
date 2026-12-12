# Frontend open-source research and operationalisation baseline — Phase 161

**Date:** 2026-12-12  
**Repository baseline:** `main` at `443bb6f393487b764d42249483a3cc81b9e5a9e5`  
**Scope:** current React frontend inventory, reusable open-source implementation sources, and the next operationalisation boundaries.

## 1. Verified repository inventory

The inspected `main` tree contains:

- 488 tracked files in the repository tree.
- 155 files under `apps/web/src/`.
- 50 frontend test files matching the repository's `.test.*` / `.spec.*` conventions.
- 15 dedicated `*Workspace.tsx` components.
- 91 canonical module records across 16 workstreams.
- Current module catalogue state: **11 In progress; 80 Planned**.

The module catalogue and the frontend coverage matrix are the current status sources. The older Phase 122 report records the historical 7/84 split at that earlier point in delivery; it must not be used as the current count. Roadmap labels are not acceptance evidence.

The current coverage matrix also records automated navigation safeguards for 54 application views, 43 generic domain workspace configurations, all 16 workstream-to-route mappings, and role/faculty/shortcut destination integrity. These checks prove route and scope traceability, not that every workflow is implemented.

## 2. Current implementation boundary

### API-backed functional slices already represented in the frontend

The coverage matrix records these functional slices as implemented to varying, explicitly bounded extents:

- Authentication/session and tenant selection.
- Academic calendars, versioned calendar policies, term dependencies, lifecycle history and controlled revisions.
- Academic organization hierarchy and lifecycle.
- Institutional resource registry.
- Course catalogue and course-offering lifecycle.
- Registrar-controlled enrolment and authenticated student self-service registration.
- Admissions intake/application and review.
- Gradebook assessment setup/opening, authorized roster access, separately authorized student identity projection, revision-protected draft score entry, immutable result snapshots, governed result release decisions and student released-results history.
- Dedicated MAC/MAD consoles, while privileged platform operations and operational telemetry remain incomplete unless backed by their own APIs and acceptance tests.

These are functional slices, not assertions that their entire catalogue modules are complete.

### Workspace foundations that must not be mistaken for operational features

The generic domain workspace configuration explicitly describes itself as a navigation/workflow foundation and states that it does not simulate business transactions. Several domains still require their real domain services, endpoints, permissions, audit/event behavior, end-to-end flows and acceptance tests. This includes, among others, finance, library, communications, timetabling/attendance, research administration, quality/accreditation, facilities/assets, reporting, records management, identity administration and global tenant lifecycle.

Do not replace missing integrations with fabricated sample records, success toasts, local-only state or invented endpoints. Where the backend contract does not exist, keep the UI transparent about the unavailable capability and implement the backend contract as a coordinated vertical slice before claiming operational status.

## 3. Open-source research and reuse decisions

### shadcn/ui

- Source: https://github.com/shadcn-ui/ui
- License: MIT (verify the exact source revision and included asset licenses at the time of each reuse).
- Relevant strengths: composable React components, accessible defaults, customizable source code, and Tailwind-oriented implementation.
- Reuse decision: selectively adapt primitives and patterns for dialogs, menus, tabs, forms, data tables, command/search, date inputs, cards and accessible feedback. Preserve ULMS tokens, approved layout, role workspaces, multi-card/multi-tab interaction model and navigation architecture. Do not replace the ULMS design system wholesale.

### Open edX frontend platform and micro-frontends

- Platform overview: https://docs.openedx.org/en/latest/developers/concepts/platform_overview.html
- Frontend platform: https://github.com/openedx/frontend-platform
- Platform source: https://github.com/openedx/openedx-platform
- Relevant strengths: independently deployable React micro-frontends, stable API boundaries, and shared frontend services for authenticated API access, configuration, logging, analytics and internationalisation.
- Reuse decision: use these as architecture and workflow references for bounded ULMS frontend packages and shared client capabilities. Do not transplant Open edX's Django/Python service architecture into the NestJS/Fastify/MongoDB-native ULMS backend. Any source-code reuse requires an exact file/revision and license review; no Open edX code is copied by this phase.

### General reuse gate

For every external source proposed for direct code reuse:

1. Record canonical repository URL, exact commit/release, file paths and retrieval date.
2. Verify the license at that revision and every relevant asset/font/icon license.
3. Preserve copyright, attribution and NOTICE requirements; check compatibility with ULMS distribution.
4. Review dependencies, security advisories, accessibility, keyboard behavior and maintenance health.
5. Adapt to ULMS design tokens, React/TypeScript/Vite/Tailwind stack and shared authorization/API abstractions.
6. Add tests for ULMS behavior; never import a component that bypasses tenant context, authorization, audit or data validation.
7. Do not copy secrets, demo credentials, production data or untrusted generated code.

No third-party source code is copied or installed by this research-only phase.

## 4. Prioritised vertical-slice delivery order

1. **Finish and verify student registration integrity** (PR #322 was merged to `main` after exact-head CI, CodeQL, dependency review and governance passed).
2. **Close the Gradebook lifecycle**: draft score validation and revision control → submission → moderation/approval → calculation → release/supersede/revoke → transcript/progression consumers. Maintain separate permissions and immutable audit/outbox behavior.
3. **Complete admissions-to-student-to-enrolment hand-off**: applicant identity linking, offer/decision acceptance, student resource creation, eligibility, course/programme assignment and duplicate-safe enrolment.
4. **Build the finance vertical slice** only after authoritative backend contracts exist: fee schedules, student ledger, invoices, payment intents/provider callbacks, reconciliation, refunds/waivers, permissions, idempotency and audit.
5. **Build library and communications vertical slices** with tenant-aware catalogue/circulation and audience/consent/delivery controls respectively.
6. **Operationalise platform governance**: MAC environment configuration and approved deployment-provider synchronization, tenant lifecycle, privileged identity, audit and secrets; MAD must display measured API-backed telemetry rather than static placeholders.
7. **Complete offline/device behavior**: trusted device enrollment, policy-approved data scopes, durable outbox/synchronisation, conflict handling and revocation. Cached shell alone is not academic offline support.
8. **Continue remaining academic and institutional workstreams** using the 91-module acceptance criteria and API inventory.

For every slice, require: authenticated user journey, trusted tenant binding, server-side authorization, validated API contract, loading/empty/error/unauthorized states, retry/idempotency and concurrency handling where relevant, audit/outbox evidence, automated tests, responsive/accessibility review, and synchronized documentation.

## 5. Acceptance and reporting rules

- A navigable route is not an implemented module.
- A UI form is not an operational workflow until it calls an authorized API and handles authoritative results.
- A successful HTTP response is not enough where a follow-up read or downstream transaction must be verified.
- Mark a module as verified only after the stated acceptance criteria and relevant frontend/backend/security/integration tests pass.
- Keep planned, in-progress, implemented-but-unverified and verified states distinct in delivery reporting.
- Update the 91-module matrix and related docs in the same PR as each vertical slice.
- Merge only after all required exact-head CI, CodeQL, dependency and governance checks pass.

## 6. Sources

- shadcn/ui repository and MIT license: https://github.com/shadcn-ui/ui
- Open edX platform overview: https://docs.openedx.org/en/latest/developers/concepts/platform_overview.html
- Open edX frontend-platform repository: https://github.com/openedx/frontend-platform
- Open edX platform repository: https://github.com/openedx/openedx-platform
- ULMS current frontend matrix: `docs/frontend/91-module-frontend-coverage-matrix.md`
- ULMS canonical module inventory: `apps/web/src/module-catalog-data.ts`
