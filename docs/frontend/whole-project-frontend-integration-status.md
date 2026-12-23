# Whole-project frontend and ecosystem integration status

**Scope:** the complete 91-module ULMS catalogue, every user-facing workspace, and the authenticated lifecycle across frontend, API, workers, MongoDB, identity, integrations and deployment.

**Evidence snapshot:** 2026-12-19  
**Repository:** `developulms/ulms`  
**Baseline commit:** `344d375841f9c5561902b1469b8ecfb00c088bb5`

## Completion rules

- A route, navigation item, static screen, design prototype or roadmap label is not a delivered module.
- A frontend workflow is integrated only when it uses a real API contract and validates the server response.
- A backend operation is not accepted until tenant scope, RBAC/ABAC, audit/outbox behavior, concurrency and failure handling are tested.
- A module is **verified** only after its module-specific acceptance tests and required live authenticated acceptance pass.
- Do not fabricate institutional data or report success after an unverified mutation.
- Preserve the approved modular, multi-card, multi-tabbed responsive ULMS design and the complete 91-module scope.

## Verified repository baseline

### Frontend

The React/Vite application has primary navigation, page metadata, tenant selection, OIDC Authorization Code + PKCE, in-memory access-token handling, shared authenticated API requests, route/workspace rendering, responsive shell, PWA support and a 91-module catalogue.

Dedicated workspace components currently include:
- Admissions and applicant lifecycle.
- Academic calendars, calendar policies and term dependencies.
- Academic organization hierarchy.
- Course offerings and curriculum.
- Student enrolment, student course registration and released results.
- Gradebook, assessment and moderation-related flows.
- Learning assignments and submissions.
- Institutional resource registry.
- Student and faculty role workspaces.
- MAC authorization policies, demo-data governance, environment console and platform audit.
- MAD operations overview.
- Autonomous Chat Agent.
- Device/PWA and authenticated activity surfaces.

Generic domain workspaces are explicitly disclosure-only shells: they identify the missing domain API, mark records API-pending and do not simulate business transactions. This is an intentional honesty boundary, not module completion.

PR #602 corrected the selected-module detail readiness badge so a roadmap status of `In progress` cannot be rendered as verified success. Its exact-head CodeQL, dependency review, governance, workspace install/typecheck/build and test checks passed before merge.

### Backend application modules

The current NestJS API root imports:
- MongoDB, authentication, tenant context, migrations and transactional outbox.
- Academic and academic-organization services.
- Admissions.
- Tenant demo fixtures.
- Platform administration.
- Learning.
- Activity.
- Autonomous Chat Agent.

The presence of these root modules does not imply that every catalogue workflow is implemented. The current API root does not yet import distinct backend domain modules for several catalogue areas, including finance/payments, library/circulation, staff/people, communications/notifications, timetable/attendance, institutional reporting/search, facilities, marketplace/partners and the developer ecosystem lifecycle.

### Catalogue baseline

The canonical register contains 91 modules. Its recorded status is 11 `In progress`, 80 `Planned`, and 0 `Verified`. These are roadmap states, not acceptance counts. No module should be promoted to verified merely because it has a component, route, contract helper or partial endpoint.

## Integration work register

| Workstream | Frontend evidence | API/service evidence | Acceptance still required |
|---|---|---|---|
| Identity and tenant context | OIDC PKCE, in-memory token, tenant switch and shared request helper | Authentication, authorization and tenancy modules | Production issuer/client, revocation/session lifecycle, MFA, role journeys and cross-tenant negative tests |
| Academic administration | Dedicated calendar, policy, organization, curriculum and course-offering workspaces | Academic and academic-organization modules | Full role-based lifecycle, timetable/attendance contracts and live acceptance |
| Admissions | Intake/application applicant and reviewer workflows, decisions, withdrawal and student provisioning action | Admissions controller/service and tenant-scoped lifecycle | Full identity-provider handoff, membership provisioning, downstream enrolment and live role acceptance |
| Learning and assessment | Dedicated learning, gradebook and assessment surfaces | Learning and academic gradebook services | Complete instructor/learner lifecycle, file/assessment integrity and live acceptance |
| Student records/results | Student enrolment, registration and released-results surfaces | Academic enrollment and results-related services | Full authoritative student profile, transcript and record lifecycle |
| People/staff | Role and faculty navigation surfaces | No dedicated people/staff root module currently registered | People/staff service contracts, permissions, audit and full frontend lifecycle |
| Finance/payments | Generic scope shell | No dedicated finance/payment root module currently registered | Ledger, fee schedule, provider adapters, idempotent payment, refunds, reconciliation and audit |
| Library | Generic scope shell | No dedicated library root module currently registered | Catalogue, holdings, circulation, holds, fines and identity-linked access |
| Communications | Generic scope shell; notification UI reports delivery is not connected | No dedicated communications/notification root module currently registered | Templates, targeting, preferences, durable delivery, retries and observability |
| Timetable/attendance | Generic scope shell | No dedicated timetable/attendance root module currently registered | Conflict-safe scheduling, attendance capture, correction and reporting |
| Records/reporting/search | Generic scope shell and selected academic records surfaces | No broad records/reporting/search root modules currently registered | Authoritative record lifecycle, access-controlled reporting, export and tenant-safe search |
| MAC/MAD | Dedicated consoles and dashboard surfaces | Platform administration module | Provider/secret-reference control plane, deployment orchestration and authoritative operational telemetry |
| Tenant lifecycle | Navigation and platform-admin surfaces | Tenancy context exists; full tenant lifecycle module is not registered at API root | Provision, activate, suspend, retire, audit and rollback |
| Integrations/developer/partners/marketplace/billing/hosting | Generic scope shells | No complete corresponding domain root modules registered | Provider registry/adapters, credentials/scopes/quotas, partner/extension lifecycle and entitlements |
| Offline/device/PWA | PWA shell, install/update and device surfaces | Device registration/sync APIs not established by current API root | Tenant-isolated IndexedDB, durable sync, conflict resolution, revocation and offline E2E |
| Autonomous agent | Dedicated chat agent workspace | Agent module and worker infrastructure | Remaining approval permissions, multi-provider operations, durable plans, multimodal lifecycle, MAC/MAD operations and live acceptance |

## Delivery sequence

1. **Shared frontend integration:** stable API error taxonomy, session-expiry/revocation behavior, trusted tenant switching, route guards, authorization-aware actions, consistent loading/empty/retry/conflict/offline states and accessibility.
2. **Close existing service-backed slices:** complete acceptance for academic calendars/policies/organizations, curriculum, offerings, enrolment, admissions, learning, gradebook/results, platform administration and agent workflows.
3. **Add missing backend domains in dependency order:** people/student profiles and records; timetable/attendance; finance ledger/payment orchestration; library; communications; reporting/search; integrations/developer ecosystem; hosting/marketplace/partners and remaining platform lifecycle.
4. **Build each frontend workspace against its real OpenAPI contract:** list/detail/create/edit/submit/review/approve/publish/retire/archive/restore/export lifecycle as applicable. Add server-response validation and component/E2E tests in the same delivery slice.
5. **MAC/MAD integration:** server-side secret references only, environment synchronization, provider capability checks, deployment preflight, immutable releases, audit, smoke tests, rollback and evidence-backed service health.
6. **Live acceptance:** trusted OIDC provider, frontend domain, API runtime, MongoDB replica set, workers/schedulers, secrets and integrations. Test student, faculty, registrar, finance, librarian, staff and platform-admin journeys plus denied access, tenant isolation, audit/outbox, PWA install/update and rollback.

## Live deployment gate

The repository deployment guide currently records Vercel and shared-hosting providers as unconnected. A static frontend build/deployment does not deploy the API, workers, MongoDB or identity provider.

A live authenticated deployment must not be claimed until:
- Provider account/project, domain, HTTPS and rollback are configured.
- Trusted OIDC issuer/client/redirect URIs and production session policy are verified.
- API and worker runtimes are deployed with least-privilege service identities.
- MongoDB replica set, controlled migrations, indexes and backups are verified.
- Secrets are injected server-side and never exposed in `VITE_*` values or browser bundles.
- Authenticated role journeys, cross-tenant denial, durable mutations, audit/outbox, readiness, PWA and rollback smoke tests pass against the deployed commit.

**Current deployment status:** not verified as a live authenticated ecosystem. External provider credentials/configuration and deployment acceptance remain prerequisites. Keep feature flags for unaccepted production capabilities disabled.

## Change control

Update this document, the module catalogue and roadmap in the same delivery slice as implementation. Record exact commit SHA, PR, required check conclusions, test coverage, live environment evidence and remaining external prerequisites. Do not inflate module completion counts.


## Evidence amendment — authenticated Activity cursor pagination

PR work on branch `frontend/activity-cursor-pagination` adds stable keyset pagination to the authenticated self-service Activity feed:

- `GET /activity/me` accepts a bounded `limit` (1–50, default 25) and opaque `cursor`.
- The continuation boundary uses the descending `occurredAt` plus `_id` ordering already supported by migration `0039`'s tenant/subject timeline index.
- The service obtains the verified subject and tenant-scoped collection from the trusted tenant context; cursor filters cannot select another subject or tenant.
- The API returns `nextCursor` only when another page exists and validates malformed/oversized cursors as client errors.
- The Activity workspace validates the continuation contract, appends deduplicated rows, exposes a Load more action, and resets pagination when the tenant/session changes. The shared API client aborts outstanding tenant-scoped GET requests on context replacement.
- Focused service tests cover page boundaries, stable same-timestamp ordering, malformed cursors, bounded limits and unauthenticated context.

This is an incremental authenticated Activity slice, not proof of the entire Activity lifecycle or live production acceptance. Historical backfill/retention policy, live browser acceptance, multi-tab session expiry and cross-subject/cross-tenant deployed denial tests remain release gates.


## Evidence amendment — student self-service tenant/session cleanup

The Student Portal course-registration workspace now clears tenant-scoped offerings, enrolment history, withdrawal snapshots and pending mutation state when the active institution changes or the authenticated session expires. It invalidates stale load/mutation generations before reloading under the new tenant context; session expiry marks both data sources unauthorized and disables registration/withdrawal until re-authentication. Focused regression coverage verifies both event subscriptions, cleanup and listener removal.

This protects the existing registration workflow from stale cross-institution display. It does not replace server-side tenant isolation or deployed cross-tenant denial tests, and it does not implement the separately documented waitlist, prerequisite, fee-hold or timetable-collision rules.


## Evidence amendment — course catalogue and offering tenant/session cleanup

The dedicated Courses & Offerings workspace now invalidates outstanding reads and mutations and clears courses, offerings, calendars, organization hierarchy, active tabs, filters, edit/create forms and lifecycle action snapshots when the institution changes or the session expires. On tenant replacement it reloads the four authoritative registry projections under the new tenant context. On session expiry it clears protected records and marks course, offering, calendar and organization projections unauthorized. Regression tests cover both event paths and listener cleanup.

This is frontend context isolation. It does not replace tenant-scoped server authorization or deployed multi-tenant acceptance, and it does not establish completion of the full course scheduling, capacity, registration, attendance and teaching lifecycle.


## Evidence amendment — Gradebook tenant/session cleanup

The Gradebook workspace now listens for active-tenant replacement and session expiry. Both paths invalidate all outstanding offering, assessment, roster, student-identity, account-link, score, moderation, grading-scheme, result, snapshot and release-history reads/mutations and clear pending release intent. Institution changes clear the selected offering and all dependent gradebook projections before reloading offering choices under the new context. Session expiry clears the selected offering and available choices and requires re-authentication. Regression coverage verifies event registration, invalidation, clearing and listener removal.

This is frontend defense-in-depth for a high-sensitivity academic records workspace. Server-side authorization and tenant-scoped database enforcement remain authoritative; deployed cross-tenant denial, live browser expiry and multi-tab acceptance are still required.


## Evidence amendment — admissions tenant/session cleanup

The Admissions workspace now invalidates outstanding read and mutation generations and clears institution-scoped programme options, intakes, reviewer applications, applicant self-service applications, selected review records and withdrawal snapshots when the active institution changes or the authentication session expires. On tenant replacement it reloads the API projections under the active context; on session expiry it clears availability and protected records and requires re-authentication. Regression tests cover both event paths and listener cleanup.

This is frontend defense-in-depth. It does not replace tenant-scoped server authorization or deployed multi-tenant acceptance, and it does not complete admissions-to-student provisioning, identity reconciliation, payment clearance or downstream enrolment lifecycle acceptance.


## Evidence amendment — registrar enrolment context lifecycle

The registrar enrolment workspace now invalidates outstanding reads and mutations, clears selected student/offering state, student lists, offering lists, enrolment rows, loaded-offering identity, search and withdrawal state on institution changes or session expiry. Institution changes reload student and offering choices under the active context; session expiry leaves protected data cleared and presents a sign-in-required message. Regression tests cover both transitions and listener cleanup.

This is frontend stale-data protection only. Backend tenant authorization and transactional enrolment rules remain authoritative; live cross-tenant denial and authenticated deployment acceptance are still required.


## Evidence amendment — learning workspace context lifecycle

The learning workspace invalidates outstanding student assignment, instructor assignment, offering-context and submission-review operations when the institution changes or the authenticated session expires. It clears student assignments, instructor assignments, submissions, selected assignment, offering and draft/review fields; institution replacement reloads student assignments under the active context, while session expiry clears protected data and requires sign-in. Regression tests cover both transitions.

This is frontend stale-data protection only. Server-side tenant and course-offering authorization remains authoritative; live OIDC, cross-tenant denial and deployed acceptance remain outstanding.


## Evidence amendment — student released-results context lifecycle

The student released-results workspace invalidates active result reads and clears protected rows, pagination cursors, snapshot de-duplication state, history filters, loading flags and notices when the institution changes or the authenticated session expires. On institution replacement it reloads results under the active context; on session expiry it clears protected state and displays a sign-in-required message. Event listeners are removed on workspace cleanup. Focused lifecycle assertions cover both transitions.

This is frontend stale-data protection only. It does not replace server-side tenant/subject authorization or prove live identity-provider expiry, cross-tenant denial, audit correctness or deployed acceptance.


## Evidence amendment — institutional registry context lifecycle

The institutional resource registry invalidates in-flight reads and mutations, clears protected registry rows, query filters, registration form values and archive/withdrawal dialog state when the active institution changes or the authenticated session expires. Institution replacement reloads the registry using the active tenant context; session expiry clears protected state and requires sign-in. Event listeners are removed on unmount. Regression assertions cover both context transitions.

This is frontend stale-data protection only. It does not replace server-side tenant/role authorization or prove deployed cross-tenant denial, authoritative domain lifecycle correctness or production acceptance.


## Evidence amendment — academic term dependency context lifecycle

The academic term dependency register invalidates in-flight reads and register/release mutations, clears protected dependency rows, selected record IDs, release reasons and transient messages when institution context changes or the authenticated session expires. Institution replacement reloads the register for the active context; session expiry clears protected state and requires sign-in. Lifecycle listeners are removed on unmount. Regression assertions cover both transitions.

This is frontend stale-data protection only. Server-side tenant/role authorization, immutable audit events and term lifecycle rules remain authoritative; deployed cross-tenant denial and production acceptance are still required.


## Evidence amendment — authenticated Activity response validation (PR #638)

PR #638 was squash-merged to `main` on 2026-12-18 as `d2a29039bdadc269dabda87bc8b1e6c3a398ebc4`. The Activity frontend now validates the authenticated feed response against its strict response contract before rendering records, rejecting malformed structures and unsafe or duplicate event data rather than treating an untrusted payload as a valid feed. Regression tests cover malformed responses, unsafe identifiers, duplicate events and invalid timestamps.

Exact-head checks for `d694c034c3a4d50262754012cc6ae2520887cfd4` all passed before merge: ULMS workspace install/typecheck/build/test, CodeQL (no new alerts in changed code), dependency review and required governance documents. The CI job provisioned a three-member MongoDB replica set and authenticated worker-role database before running the workspace checks.

This is a bounded Activity response-integrity improvement. It does not complete the Activity domain's historical backfill/retention, deployed browser acceptance, full multi-tab session expiry or cross-tenant deployed denial tests. It does not change the canonical 91-module roadmap counts or establish live whole-ecosystem deployment readiness.


## Evidence amendment — authenticated notification inbox (19 December 2026)

- PR [#654](https://github.com/developulms/ulms/pull/654) merged to `main` as `344d375841f9c5561902b1469b8ecfb00c088bb5`.
- Exact-head required workflows completed successfully: ULMS continuous integration, ULMS API container image, CodeQL, Dependency review and Repository governance.
- The merged slice adds the tenant-scoped MongoDB inbox, migration `0051`, authenticated recipient-only listing/read-state, permission-gated same-tenant member creation, transaction-bound outbox event, and authenticated React Notifications workspace.
- External email/SMS/push dispatch, provider receipts/retries/dead-letter handling, preferences, audience targeting and scheduled campaigns remain unimplemented. This is not a complete communications center.
- The 91-module live-acceptance register remains authoritative: 91 catalogue entries, 0 modules verified. No live authenticated ecosystem deployment is established by this merge.
- Repository governance finding: the `main` branch protection endpoint currently reports protection disabled and no required status checks. Owner-side branch protection must be enabled and verified; passing PR workflows alone does not enforce future merges.

**Current evidence commit:** `344d375841f9c5561902b1469b8ecfb00c088bb5` (19 December 2026).


## Evidence amendment — authenticated notification inbox cursor pagination (PR #656)

- PR [#656](https://github.com/developulms/ulms/pull/656) merged to `main` on 2026-12-19 as `1be11abb399f2a3347288a5142d5199c3cc45d95`; its parent is `4e45bbd79c6c6b9fb013ce0c546b6c010145e03b`.
- Exact-head workflows completed successfully before merge: ULMS continuous integration, ULMS API container image, CodeQL, Dependency review and Repository governance.
- The authenticated tenant notification inbox now uses bounded keyset pagination (1–50, default 25), canonical opaque cursor validation, stable descending `createdAt` + `_id` ordering, and recipient-scoped continuation queries. The frontend validates page responses, appends without duplicate notification IDs, supports Load more and resets pagination on tenant/session context changes.
- Service and frontend regression tests cover pagination boundaries, stable ordering, malformed cursors/page sizes and the frontend continuation contract.
- This is pagination for persisted in-app notifications only. It does not implement external email/SMS/push delivery, delivery receipts/retries/dead-letter handling, preferences, audience targeting or campaigns. It does not establish a live authenticated deployment.
- The canonical 91-module register remains unchanged: 91 catalogue entries, 0 modules verified. In particular, COM-003 remains unverified until the full communications delivery lifecycle passes its acceptance gates.
- The main branch protection finding remains unresolved: the latest branch metadata reports protection disabled and no required status checks. Owner-side configuration is still needed.

**Current evidence commit:** `1be11abb399f2a3347288a5142d5199c3cc45d95` (19 December 2026).


## Evidence amendment — notification tenant/session stale-operation guards (PR #658)

- PR [#658](https://github.com/developulms/ulms/pull/658) was squash-merged to `main` on 2026-12-19 as `153b19cacb1e20378a177d0601508f0e6c9090e5`.
- Exact-head workflows passed before merge: ULMS continuous integration (including three-member MongoDB replica-set startup, authenticated worker-role database setup, frozen dependency installation, typecheck, workspace build and tests), CodeQL, Dependency review and Repository governance.
- The authenticated Notifications workspace now uses an operation epoch to ignore stale inbox reads, pagination responses, read-state mutations and send responses after tenant/session context replacement. Tenant replacement and session expiry clear institution-specific recipient/title/message drafts and reset in-flight UI state. Regression assertions cover stale-operation invalidation and guarded loading/sending updates.
- This is frontend defense-in-depth only. Server-side tenant authorization remains authoritative. It does not implement external email/SMS/push dispatch, provider receipts/retries/dead-letter handling, preferences, audience targeting or campaigns, and it does not establish live deployment acceptance.
- The canonical 91-module register remains unchanged: 91 catalogue entries, 11 `In progress`, 80 `Planned`, and 0 `Verified`. Whole-ecosystem authenticated deployment remains unverified.

**Current evidence commit:** `153b19cacb1e20378a177d0601508f0e6c9090e5` (19 December 2026).


## Evidence amendment — offline cache and notification pagination increments (20 December 2026)

- PR [#746](https://github.com/developulms/ulms/pull/746) merged as `2ddf6ace005cb21cc533732cf501424730fcb78f`. Its exact-head ULMS continuous integration, CodeQL, Dependency Review and repository-governance workflows completed successfully. It adds a bounded, tenant-and-subject-partitioned IndexedDB cache for approved published learning content, course catalogue and academic calendar records. It rejects sensitive payload fields, caps payload size and expiry, and supports scoped cleanup and expiry purging.
- PR [#745](https://github.com/developulms/ulms/pull/745) merged as `898c4bf491ad35195b0fd49eefb22e62c02fc845`. Its exact-head ULMS continuous integration, CodeQL, Dependency Review and repository-governance workflows completed successfully. It detects repeated/cyclic notification cursors and rejects duplicate notification IDs across pages rather than silently dropping inconsistent records.
- These increments do not complete OFF-002/OFF-003/OFF-004 or COM-003. Offline cache application-shell wiring, durable synchronization, conflict resolution, cross-tab coordination and browser E2E remain outstanding. External notification delivery, provider receipts/retries/dead-letter handling, preferences, audience targeting and campaigns remain outstanding.
- Follow-on PR [#747](https://github.com/developulms/ulms/pull/747) adds a tested lifecycle-binding helper to purge the previous tenant/subject cache scope after tenant changes and the active scope after session expiry. The helper is not yet mounted in the authenticated application shell; exact-head CI and CodeQL were still running at this evidence snapshot.
- No catalogue module is promoted to verified by these partial increments. The 91-module live-acceptance register remains the authority for module status and live acceptance.

**Evidence snapshot:** 20 December 2026; main includes commits `2ddf6ace005cb21cc533732cf501424730fcb78f` and `898c4bf491ad35195b0fd49eefb22e62c02fc845`.


---

## Evidence amendment — whole-ecosystem live status reconciliation (23 December 2026)

**This amendment supersedes the older 11 In progress / 80 Planned catalogue count and the 19–20 December evidence snapshot above.** Historical entries are retained as dated evidence, not current status.

### Current source-of-truth counts

The current main version of apps/web/src/module-catalog-data.ts was inspected directly:

- Catalogue records: **91**.
- Unique module IDs: **91**.
- Roadmap labels: **91 In progress, 0 Planned**.
- Fully verified/accepted modules: **0**.

The label change does not mean 91 modules are operational. Every entry still requires module-specific implementation, authorization, persistence, tests and live acceptance. The current docs/frontend/91-module-live-acceptance-register.md must be reconciled with this source; do not reuse its earlier 66/25 or 11/80 counts as current.

### Current backend root registration

The current services/api/src/app.module.ts registers MongoDB, authentication, tenant context, migrations, transactional outbox, academic, academic organization, admissions, tenant demo fixtures, platform administration, learning, activity, autonomous agent, notifications, library, people and announcements modules.

Registration is evidence of a backend module boundary, not proof that all catalogue workflows in that domain are complete. Finance/ledger/payment orchestration, full timetable/attendance lifecycle, analytics/reporting/search, developer ecosystem, marketplace/partner and full hosting orchestration remain material delivery gaps. Some existing module registrations also contain only partial vertical slices.

### Frontend operationalization boundary

The current DomainWorkspace.tsx still defines broad persona and domain scope/workflow descriptions. These descriptions, module routes, navigation destinations and the 91-entry catalog are not substitutes for domain-owned API-backed workflows. The dedicated workspace list and generic fallback must be assessed separately. Any generic API-pending or disclosure-only workspace remains non-operational.

Existing dedicated frontend evidence includes admissions, academic calendars/policies/terms, organization hierarchy, curriculum/course offerings, enrolment/registration, learning assignments/submissions, gradebook/results, student/faculty role workspaces, MAC, MAD, activity, notifications, devices/PWA and selected platform/agent surfaces. Each still has its own incomplete acceptance gates; this list is not a declaration of module completion.

### New global research requirements added 23 December

The repository research crosswalk docs/research/ULMS-regional-privacy-records-and-AI-governance-crosswalk-2026-12-23.md adds configurable jurisdiction profiles and engineering requirements for Quebec Law 25, Canadian PIPEDA where applicable, US FERPA where applicable, EU GDPR, the EU AI Act and WCAG 2.2. Requirements cover privacy impact assessment, data inventory/classification, retention and legal holds, subject access/correction, cross-border disclosure controls, source-authorized search/analytics/exports, AI use-case classification and human oversight, incident response and accessibility.

These are architecture and product-engineering requirements, not a legal applicability determination, certification or compliance claim. Institutions must obtain their own legal review.

### Repository activity and verification boundary

- Primary repository research PR #1024 merged as ca52c18c273fc5cfc017ab345b7d9035f8a70772.
- Recovered companion research PR #349 merged as 34128e41e2de6f35f9f65d49552712c6aec54eec.
- Both PR heads passed their required CI, CodeQL and repository governance checks; dependency review passed where configured.
- The current primary mainline post-merge ULMS CI and CodeQL runs were still in progress at the last check. Repository governance had passed. The companion's dependency audit and governance had passed; ULMS CI and CodeQL were still in progress.
- PPL-003 reconciliation PR #1021 has all recorded PR-head checks successful but GitHub rejected the merge because the PR has merge conflicts. It remains unmerged; resolve conflicts against current main and rerun checks before considering merge.

### Immediate parallel delivery lanes

1. **Frontend:** replace generic disclosure-only workspaces with dedicated authenticated domain workflows, mapped to all 91 module IDs and actual OpenAPI operations.
2. **Identity/platform:** finish tenant lifecycle, membership provisioning, RBAC/ABAC, MFA provider lifecycle, privileged approvals, audit coverage and secret-store integration.
3. **Academic/learning/records:** finish admissions handoff, timetable/attendance, progression persistence/review, content storage, assessment/moderation, result release and transcript lifecycle.
4. **Finance/library/communications:** implement ledger/payment/refund/reconciliation; catalogue/circulation/holds/fines; audience, preferences, external delivery, receipts and retries.
5. **MAC/MAD/operations:** complete environment/secret reference control, provider synchronization, tenant provisioning, telemetry, SLOs, incident management, backup/restore and deployment rollback.
6. **Integrations/developer/analytics:** complete versioned adapters, signed webhook consumers, idempotent inbox processing, API credentials/quotas/SDKs, source-authorized search, reports and secure exports.
7. **Offline/device:** mount cache lifecycle into the app shell, durable tenant/subject-scoped sync, conflict decisions, revocation and browser acceptance.

All lanes retain common trusted tenant context, server-side authorization, MongoDB replica-set transactions, audit/outbox, response validation, accessibility and cross-tenant negative tests. Merge order follows dependencies. Do not mark a module verified from a policy helper, route, UI shell, passing unit test or documentation update alone.

**Evidence boundary:** this is a static repository inspection and workflow snapshot. No live identity provider, production MongoDB deployment, external provider delivery, authenticated browser acceptance or production deployment was verified by this amendment.


### Direct frontend workspace imports verified in current App.tsx

The current primary application shell imports or lazy-loads dedicated components for: Module Catalog; Gradebook; Academic Calendar Policy; Academic Timetable; Academic Term Dependencies; Student Released Results; Student Profile; Announcements; Student Enrollment; Faculty; Role; MAC Demo Data; MAC Authorization Policy; MAC Platform Audit; MAC Grant Inventory; MAD Operations Overview; MAC Environment; Tenant Demo Fixtures; Preferences; Devices/PWA; Hosting Deployment; Institutional Resources; Library; Course Offerings; Curriculum; Enrollment; Admissions; Learning; Student Portal Navigation; Authenticated Activity; Authenticated Notifications; Chat Agent; and multi-tab workspace navigation.

This list is a component/import inventory only. It does not prove each component has complete lifecycle coverage, that every module ID maps to a dedicated component, or that its backend workflow is fully accepted. The generic DomainWorkspace remains a separate fallback/scope surface. Each dedicated workspace still requires API contract, tenant/role enforcement, response validation, persistence, audit/outbox, accessibility, tests and live acceptance.
