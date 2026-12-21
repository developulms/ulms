# ULMS global ecosystem research and repository implementation audit

**Research and audit date:** 2026-12-20  
**Repository audited:** `developulms/ulms`, default branch `main`  
**Main tree commit:** `22877a71afde877ff0731845f74800f33ebf6cee`  
**Companion repository audited:** `helloinnovators4/ulms`, default branch `main`  
**Companion tree commit:** `b5d100f031a2a88eca2f6bf108a7c87e091813a9`

## Current repository refresh — 2026-12-21 (post-PR #819)

This section supersedes earlier point-in-time refreshes below. Older inventories and PR counts are retained as historical snapshots, not current state.

- **Current development main commit:** `d2a28f2377034f59d1ec2e4e17b34b5b05d5deb3` (PR #819, IAM-008 secret reference governance foundation).
- **Current recovered-repository main commit:** `51946f071973dfa5148fb392eba4d69138344cf1`.
- **Canonical programme on main:** 91 atomic modules across 16 workstreams; **32 In progress, 59 Planned, 0 fully implemented and accepted, 0 verified**.
- **In-progress module IDs:** PLT-001, PLT-002, PLT-003, PLT-004, PLT-005, PLT-006, IAM-003, IAM-004, IAM-005, IAM-008, ACA-001, ACA-002, ACA-003, ACA-004, ACA-005, ACA-006, ACA-007, LRN-005, LRN-007, LRN-008, REC-004, PPL-001, FIN-005, FIN-007, COM-003, MAD-002, INT-001, INT-003, DEV-001, OPS-002, OPS-003 and ANA-002.
- **Open PR inventory at this observation:** 64 in `developulms/ulms`; 63 drafts and one ready documentation PR (#820). Branch count is not a completion count.
- **PR #803:** merged as `b1b99eef41de1b1689278d78644cf9f8116e0683`; canonical catalogue/research status reconciliation.
- **PR #804:** merged as `9cee0868c7786712d1997bcdd5ba366ac72f27d1f`; global standards research and acceptance recommendations.
- **PR #805:** merged as `d10109cfe19be2e38636290fb1ff28a702f27d1f`; OPS-002 privacy-safe structured HTTP telemetry. Exporters, worker/MongoDB instrumentation, metrics, retention/access controls, alerting, MAD integration and live acceptance remain outstanding.
- **PR #806:** merged as `cc204207b6b2f54969d5b373c795a8bf8e432f64`; post-OPS-002 research/audit refresh.
- **PR #811:** merged as `3c749c9847f65cec4b586551fc9070bc5a348626`; INT-001 immutable versioned provider adapter contract. Runtime registry, concrete connectors, credential exchange/rotation, health/circuit breakers, MAC/MAD administration, provider conformance and replica-set acceptance remain outstanding.
- **PR #812:** merged as `64840fecbb3036b43d4cb4556c392b4e7ee362b8`; recursive repository path inventory and parity refresh.
- **PR #813:** merged as `447200ee10acf7fe63bdd1c417abb7c8a4af872c`; research and parity audit refresh.
- **PR #816:** merged as `39bb048d37a7229e56fa5fb963a3ab57c36b00a6`; OPS-003 deterministic health-alert policy. Durable alert state, metrics collection, notifications/escalation, silencing, MAD integration and operational acceptance remain outstanding.
- **PR #817:** merged as `eac64fea761f0edaa850407126138deb0b8a354c`; research and parity audit refresh after OPS-003.
- **PR #818:** merged as `25100a371e7f2694b07cb28d72409c47234810b1`; IAM-005 privileged access policy foundation. Durable request/approval/revocation lifecycle, quorum, APIs, break-glass, session binding, full audit lifecycle, MAC/MAD visibility and replica-set/end-to-end acceptance remain outstanding.
- **PR #819:** merged as `d2a28f2377034f59d1ec2e4e17b34b5b05d5deb3`; IAM-008 metadata-only secret reference governance with explicit scope, owner/consumer allowlist, lifecycle/version and bounded rotation policy. Vault integration, workload identity, automated rotation, revocation, key hierarchy, audit, MAC/MAD and provider acceptance remain outstanding.
- **Repository tree comparison, recomputed from both recursive default-branch trees:** 902 development files, 488 recovered-repository files, 91 shared paths, 811 development-only paths, 397 recovered-only paths, 1,299 distinct paths. This is path-only evidence, not semantic or content parity. The three newly merged IAM-008 files are included in the updated development-only manifest.
- **Original-repository parity PRs #297–#299:** merged; the latest observed original main commit is recorded above. Full cross-repository reconciliation remains incomplete despite the path manifest.

The canonical 91-module register remains the source of truth. A module remains In progress or Planned until its full cross-layer acceptance evidence is met; a screen, policy helper, API slice, test subset, open PR or documentation artifact alone is insufficient.

## 1. Executive conclusion

ULMS is being developed as a university-wide, multi-tenant digital campus ecosystem, not only as a learning management system. Its scope includes academic administration, learning, student and staff services, records, finance, library, communications, platform governance, integrations, developer services, offline/device capabilities, operations and analytics.

The current `developulms/ulms` repository has a substantial React frontend, NestJS/Fastify API, MongoDB-native migrations and domain services, security foundations, test suites and extensive documentation. However, the canonical 91-module catalogue on `main` records **32 modules In progress, 59 Planned, 0 fully accepted and 0 verified**. “In progress” includes partial domain slices and is not equivalent to production completion. The zero completed/verified counts are the honest programme-level result until every module's defined acceptance gates pass.

There are also many active draft pull requests with useful implementation increments not yet merged into `main`. These must be reviewed as separate evidence, not silently counted as main-branch implementation. This audit therefore distinguishes:
1. merged code visible on the audited main branch;
2. unmerged PR/branch contributions;
3. policy, contract, UI or documentation-only increments;
4. fully accepted and verified modules (none recorded in the canonical catalogue).

## 2. Global reference ecosystem

### 2.1 Higher-education and LMS platforms

| Reference | What ULMS should learn | Reuse decision |
|---|---|---|
| Moodle | Course activities, gradebook, plugin lifecycle, role-aware learning workflows and extensibility. | Requirements and workflow reference. Moodle is GPL-3.0; do not transplant PHP platform code into ULMS. |
| Open edX | Learner/authoring separation, React micro-frontends, independently deployed applications, documented APIs and shared frontend services. | Architecture/workflow reference. Check AGPL-3.0 obligations before any source reuse. |
| Sakai | Higher-education teaching/collaboration, course sites, assessment and institutional adoption workflows. | Requirements and UX reference; evaluate specific licence and dependency before reuse. |
| Canvas LMS | Assignment, grading, course, teacher/student workflows and mature API patterns. | Requirements/edge-case reference. Canvas repository is AGPL-3.0; no source transplant without explicit legal review. |
| Frappe Education / ERPNext | Admissions, student/teacher administration, fees, scheduling, attendance and education ERP workflows. | Domain-process reference. Frappe Education licence signals have historically differed across project metadata; verify exact source licence before reuse. |
| Higher-education ERP/SIS suites | Student lifecycle, finance, HR, procurement, registrar workflows, institutional reporting and enterprise integration. | Domain completeness and integration reference, not a reason to add a parallel ERP stack. |

Open edX's documented architecture describes LMS and Studio with independently deployed applications and React micro-frontends; its platform overview also describes shared frontend services. This supports ULMS's specialist-workspace approach without requiring ULMS to adopt Open edX's Django backend. See https://docs.openedx.org/en/latest/developers/concepts/platform_overview.html and https://docs.openedx.org/en/latest/developers/references/developer_guide/architecture.html.

### 2.2 Interoperability standards

ULMS should implement adapters and conformance-oriented contracts for relevant 1EdTech standards rather than inventing proprietary replacements.

| Standard | Ecosystem purpose | ULMS target |
|---|---|---|
| Edu-API | Higher-education enterprise data exchange | Organization, course, enrollment and outcome integration between SIS, LMS and campus services |
| LTI 1.3 / LTI Advantage | Secure tool launch and learning-tool integration | Third-party tools, identity context, assignment/grade services |
| QTI 3 | Assessment item, test and result exchange | Question banks, exams, assessment import/export |
| Caliper Analytics | Learning activity event vocabulary | Analytics and interoperable activity telemetry |
| CASE | Competency and academic standards exchange | Curriculum outcomes, competency frameworks and progression |
| Common Cartridge | Learning content packaging | Course import/export and content portability |
| Open Badges 3 | Verifiable achievements | Digital credentials and co-curricular achievements |
| Comprehensive Learner Record (CLR) | Portable learner achievement record | Verifiable learner history and credential portability |
| OneRoster 1.2 | Roster/course/grade exchange, principally K–12 | Optional adapter where partner institutions use it; Edu-API is the higher-ed-oriented target |

Official standards directory: https://standards.1edtech.org/  
Standards overview: https://www.1edtech.org/standards/details  
LTI overview: https://www.1edtech.org/standards/lti  
QTI 3 implementation guide: https://www.imsglobal.org/spec/qti/v3p0/impl  
Open Badges 3.0: https://www.imsglobal.org/spec/ob/v3p0

### 2.3 Identity, authorization and trust

Global identity architecture should use standards-based federation and explicit lifecycle provisioning:
- OpenID Connect for modern sign-in and identity claims; OAuth 2.0 for delegated API authorization.
- SAML 2.0 federation where required by universities and national identity providers.
- SCIM 2.0 for user/group provisioning and deprovisioning where supported.
- MFA and phishing-resistant methods for privileged operators; step-up authentication for high-impact actions.
- Server-derived actor, tenant, institution, role and device context; never accept browser-supplied identity/tenant claims as authority.
- Separate human identities, service identities, system-worker identities and API-client credentials.
- Short-lived credentials, revocation, key rotation, audit and least privilege.

Zero-trust design must continuously validate identity, device, resource and policy context rather than trusting network location. NIST references: https://csrc.nist.gov/pubs/sp/800/207/final and https://www.nist.gov/news-events/news/2023/09/zero-trust-architecture-model-access-control-cloud-native-applications.

### 2.4 Data, tenancy and platform architecture

ULMS's MongoDB-native decision is viable, but tenant strategy must be chosen by isolation, workload and scale:
- Shared collections with mandatory `tenantId`, trusted query boundaries and tenant-leading indexes can support a large, growing tenant population with similar data shapes.
- Separate databases/connections may suit a smaller, stable tenant population with stronger isolation or highly variable requirements.
- Avoid one collection per tenant in a shared database.
- For high-assurance tenants, evaluate database/user or cluster-level isolation as a deliberate service tier, not as an undocumented exception.
- Keep tenant scope enforced in API/repository boundaries and background jobs; add cross-tenant negative tests to every domain.
- Use replica-set transactions for workflows that must atomically commit business state, audit and outbox records.
- Use idempotent consumers, leases, retries, dead-letter handling and replay-safe provider/webhook processing.
- Prefer a modular NestJS application with clear domain boundaries first; split deployable services only where scale, team ownership, reliability or isolation justify the operational cost.
- Separate operational writes from analytical/reporting workloads using governed projections and traceable definitions.

MongoDB multi-tenant guidance: https://www.mongodb.com/docs/atlas/build-multi-tenant-arch/  
MongoDB driver connection patterns: https://www.mongodb.com/docs/drivers/node/current/connect/multiple-connections/

### 2.5 Security, accessibility, privacy and offline

| Area | Global reference | ULMS engineering consequence |
|---|---|---|
| Application security | OWASP ASVS 5.0.0 | Map requirements to API, UI, secrets, session, authorization, logging and release tests. |
| Zero trust | NIST SP 800-207 / 800-207A | Explicit user/service/device trust, policy enforcement and telemetry. |
| Accessibility | W3C WCAG 2.2 | Keyboard, focus, semantics, contrast, target size, error identification and assistive-technology testing. |
| PWA | MDN PWA and offline guidance | Installable manifest, service-worker cache, offline states and background sync with capability fallback. |
| Privacy | GDPR and applicable national/regional privacy laws | Data minimization, purpose limitation, retention, access/export/deletion processes, processor/vendor governance and breach response. |
| Resilience | Tested backup, restore, RPO/RTO and incident processes | Restore drills, replay/reconciliation, disaster recovery and operational ownership. |

References:
- OWASP ASVS 5.0.0: https://asvs.owasp.org/
- WCAG 2.2: https://www.w3.org/TR/wcag/
- PWA fundamentals: https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/What_is_a_progressive_web_app
- Offline/background operation: https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Offline_and_background_operation
- Background Sync compatibility caveat: https://developer.mozilla.org/en-US/docs/Web/API/Background_Synchronization_API

Do not assume Background Sync is available in every browser. ULMS must provide foreground retry and visible synchronization status when browser support is absent.

## 3. ULMS product ecosystem map

The canonical 91-module programme is organized into 16 product workstreams:

1. Platform and tenant foundations.
2. Identity and access management.
3. Academic administration.
4. Learning operations.
5. Grades and academic records.
6. Student, staff and faculty services.
7. Finance and payments.
8. Library services.
9. Communication and notices.
10. Master Admin Console (MAC).
11. Master Admin Dashboard (MAD).
12. Integration and orchestration.
13. Developer ecosystem.
14. Offline and device capabilities.
15. Operations and reliability.
16. Reporting, search and data insights.

Shared platform capabilities are cross-cutting and must not be hidden inside a single domain: tenant context, identity, authorization, audit, configuration, localization, event/outbox, files/documents, search, observability, security, accessibility, PWA and deployment governance.

### MAC and MAD

- **MAC** is the privileged platform control plane: tenant lifecycle, platform configuration, security policies, integration/provider controls, infrastructure orchestration and synthetic demo-data lifecycle.
- **MAD** is the operational visibility plane: service health, tenant onboarding/activity, reliability, resource consumption, financial/operational indicators and alerts.
- They must share platform identity, grants, step-up/MFA, policy, audit, event and data services.
- MAC-managed demo fixtures must be synthetic, isolated, explicitly enabled and removable. Production must never be auto-seeded.
- Environment configuration is managed through MAC and synchronized to approved Vercel environments only through audited, verified and rollback-capable operations. Secret values remain in approved secret stores; MAC should manage references and policy, not expose secret material.

## 4. Main-branch implementation inventory

### 4.1 Repository snapshot

At the latest audited main commit `d2a28f2377034f59d1ec2e4e17b34b5b05d5deb3` (2026-12-21):
- 962 recursive Git tree entries, including **902 files**.
- 270 files under `apps/web/src/`.
- 222 files under `services/api/src/`.
- 144 files under `services/api/test/`.
- 225 files under `docs/`.
- 82 frontend files with workspace/console/dashboard naming.
- 58 numbered MongoDB migrations.
- Existing CI, CodeQL, dependency review, API container build and deployment workflow definitions remain present in `.github/workflows/`.

These are repository inventory counts, not a claim that every file is production-complete or every test has passed. Counts change as branches merge; the commit above is the reproducible snapshot reference.

### 4.2 Canonical programme status on main

The canonical module catalog, mirrored 91-module catalogue, frontend catalogue data and traceability matrix agree on:
- 91 atomic modules across 16 workstreams.
- **32 In progress:** PLT-001, PLT-002, PLT-003, PLT-004, PLT-005, PLT-006, IAM-003, IAM-004, IAM-005, IAM-008, ACA-001, ACA-002, ACA-003, ACA-004, ACA-005, ACA-006, ACA-007, LRN-005, LRN-007, LRN-008, REC-004, PPL-001, FIN-005, FIN-007, COM-003, MAD-002, INT-001, INT-003, DEV-001, OPS-002, OPS-003 and ANA-002.
- **59 Planned.**
- 0 fully implemented and accepted; 0 verified under the strict whole-module acceptance gate.

The 32 In progress labels identify evidence-backed partial implementations or active implementation tracks; they do not mean the modules are complete. The 59 Planned modules remain in the delivery backlog. The live catalogue and integrity tests enforce the 91-module scope, 16 workstreams, 32/59 status split, dependency integrity and route coverage. Never promote a module to complete merely because a policy helper, API slice, screen or documentation artifact exists.

### 4.3 Evidence-backed main-branch capabilities

The main-branch evidence and implementation files show partial or substantial foundations in:
- Tenant request context, AsyncLocalStorage and tenant-scoped Mongo collection boundaries.
- Authentication/session, OIDC credential resolution and token revocation components; production identity-provider configuration and end-to-end rollout still need verification.
- RBAC guards and ABAC policy evaluator; complete route/domain coverage remains outstanding.
- Platform admin grants, privileged step-up, IAM-005 independently approved time-bounded privileged grant policy, platform audit read, demo-data inventory/approval/fixture APIs and MAD overview API.
- IAM-008 metadata-only secret reference governance: canonical secret-store references, explicit owner/consumer allowlists, tenant/platform scope, lifecycle/version and bounded rotation schedule. Vault retrieval, workload identity and automated rotation remain outstanding.
- INT-001 immutable versioned provider adapter contract with canonical HTTPS endpoints, secret references, capability declarations, tenant isolation, mutation idempotency and bounded retry policy; no production provider connectors or runtime registry are accepted yet.
- OPS-002 privacy-safe structured HTTP telemetry and OPS-003 deterministic health-alert policy foundations; distributed collectors, metrics persistence, notifications/escalation and full MAD integration remain outstanding.
- MongoDB migration runner, replica-set transaction foundations and transactional outbox/dispatcher.
- Academic calendar and term lifecycle, policy/revision/cancellation/restore, term dependencies and academic organization hierarchy.
- Curriculum, course catalogue, course offering, admissions and student enrollment API/workspace slices.
- Gradebook assessments, roster, score-entry, grading schemes, moderation history, immutable result snapshots and result-release foundations.
- Learning assignments and submission-related work, plus an attendance recording/correction policy foundation with explicit mark, correction and excuse permissions, optimistic revision checks and edge-case tests. Tenant-scoped attendance sessions, roster eligibility, persistence, immutable audit/outbox, reporting and offline replay remain outstanding.
- The learning workspace now describes course discussion, instructor announcement, reporting and moderation workflows with explicit server-authoritative membership, visibility, audit and safe-rendering boundaries; complete discussion persistence and subscription/notification workflows remain outstanding.
- ACA-007 academic progression policy foundation: deterministic GPA, credit and completed-term evaluation, with human-review outcomes for pending grades, active appeals and unresolved transfer credits. Tenant-scoped policy authoring/persistence, registrar review and appeal workflows, durable audit/outbox and end-to-end acceptance remain outstanding.
- FIN-007 reconciliation policy foundation: deterministic read-only matching of provider settlement lines to trusted source records, including split settlements, per-currency totals and explicit exception classes. Provider ingestion, tenant-scoped batch persistence, maker-checker approval, ledger posting, exports and replica-set acceptance remain outstanding.
- DEV-001 developer API contract policy foundation: versioned contract metadata, route/version alignment, scope allowlists, rate-limit metadata, schema references, deprecation chronology and idempotency requirements. Gateway route mounting, runtime authorization, credential integration, quotas, OpenAPI publication and developer portal acceptance remain outstanding.
- ANA-002 analytics metric definition policy foundation: source references, bounded query windows, safe dimension allowlists, visibility rules and minimum cohort suppression. Query execution, source adapters, lineage, dashboard publication and runtime privacy controls remain outstanding.
- FIN-005 scholarship/waiver proposal policy foundation: versioned immutable proposal metadata, eligibility references, caps, effective dates, rationale and separate approval evidence. Authoritative eligibility, funding reservation, approval workflows, disbursement and ledger posting remain outstanding.
- Tenant-scoped notifications/inbox and communications preference policy.
- Agent/conversation/tool/approval/worker subsystems with dedicated security and metering foundations.
- Frontend application shell, workspace routing, responsive workspaces, role navigation, MAC/MAD screens, device/PWA-related components, and extensive contract/accessibility tests.

These are capabilities with bounded scope. Their presence does not establish end-to-end acceptance of the associated catalogue module.

### 4.4 Known partial or unimplemented product areas

The current catalogue marks 59 modules Planned. Important unclosed product areas include:
- Full admissions-to-student provisioning and end-to-end student lifecycle.
- Faculty/school/department administration beyond existing organization hierarchy.
- Complete academic progression policy authoring, registrar standing/appeal workflows and audit; timetable and room scheduling.
- Full learning-content lifecycle, activities, assignments/submissions, gradebook aggregation and attendance.
- Complete grade review/approval, official record management and transcript services.
- Student/staff/faculty profiles, responsibilities, assignments and people documents.
- Full fee schedules, student ledger, payment/receipt lifecycle, scholarships, refunds and end-to-end reconciliation workflow; the deterministic FIN-007 preview policy alone does not close finance acceptance.
- Library catalog, digital resources, circulation, holds and fines.
- Announcement publishing, audience segmentation, templates and channel preferences.
- Complete MAC tenant/configuration/security/integration/demo-data console workflows and Vercel sync.
- MAD full health, reliability, capacity, finance and alerting coverage.
- Provider adapters, verified webhooks, payment/hosting orchestration.
- Developer API gateway, credential quotas, SDK and extension lifecycle.
- PWA installability, tenant-partitioned offline persistence, durable sync, conflict resolution and device registration.
- Background job orchestration, centralized observability, backup/restore and disaster recovery.
- Institutional reporting, analytics, secure scheduled exports and cross-domain search.

## 5. Recovered repository reconciliation

Both repositories are accessible and must be treated as evidence-bearing source repositories, not as disposable copies.

| Inventory | `developulms/ulms` main (2026-12-21) | `helloinnovators4/ulms` last audited snapshot |
|---|---:|---:|
| Recursive tracked files | 886 | 487 |
| Web source files | 270 | 98 |
| API source files | 217 (`services/api/src`) | 164 (`apps/api/src`) |
| API test files | 139 | Existing tests are co-located as `.spec.ts`; separate `apps/api/test(s)` count is 0 |
| Documentation files | 219 (`docs/`) | 201 (`DOCS/`) |

Path-level comparison at the audited commits found 91 shared file paths: 46 have identical Git blob SHA and 45 differ. The newer repository also has many source files absent from the older tree, while the older repository retains 396 paths not present in the newer tree (including DOCS records and legacy API/frontend material). These path counts are not a semantic parity score.

**Required reconciliation method:**
1. Preserve both histories and all unique work until reviewed.
2. Inventory every old-only API/frontend/documentation path and map it to the current architecture.
3. Compare same-purpose files semantically, not just by path or filename.
4. Port valuable domain behavior, tests, acceptance evidence and documentation into the current stack; resolve conflicts deliberately.
5. Record source path, destination path, disposition (ported, superseded, duplicate, retained, rejected), reason, owner and test evidence.
6. Preserve the 91 module IDs and the live acceptance register.
7. Verify the catalogue mirror and traceability matrices after every reconciliation batch.
8. Do not claim repository parity while old-only items remain unreviewed.

Existing reconciliation records in `docs/repository-reconciliation/`, `docs/reconciliation/`, `docs/recovery/` and `docs/frontend/` remain required inputs. This audit does not replace those detailed registers.

## 6. Open-source reuse and licensing policy

Existing research register: `docs/research/open-source-source-register.md`.

- Prefer MIT/Apache-2.0/BSD libraries for focused UI and utility gaps, after checking exact release and transitive dependencies.
- Candidate libraries already researched include TanStack Table, Radix Primitives, shadcn/ui, React Hook Form and Zod.
- Treat Moodle (GPL), Open edX frontend repositories (AGPL), Canvas (AGPL) and Frappe Education (GPL/AGPL signals require exact verification) primarily as workflow/architecture references unless legal review authorizes code reuse.
- Record exact upstream URL, tag/commit, licence file, copied paths, notices, modifications, package version, dependency tree, security advisories, accessibility evidence, owner and rollback plan for every adoption.
- Do not introduce a second backend, database, UI shell or design system merely to reuse a donor platform.

## 7. Engineering acceptance model — no false completion

A module may be marked Implemented only when its required vertical slice exists:
1. Domain model and explicit state transitions.
2. MongoDB-native schema validator, indexes and versioned migration.
3. Trusted tenant and actor context.
4. RBAC/ABAC and privileged action controls.
5. Transactional business mutation, audit and outbox where required.
6. Authorized, documented API and typed contracts.
7. Responsive, accessible frontend workspace with loading/empty/error/denied/conflict states.
8. Unit, service, migration, HTTP replica-set, cross-tenant negative and frontend tests appropriate to the domain.
9. Synchronized docs, catalogue, dependency map and live-acceptance evidence.
10. CI green on the exact commit and deployment/operational checks where applicable.

A module may be marked Verified only after its complete acceptance suite and any required live environment evidence pass. A policy-only helper, a UI-only screen, a migration-only PR, a documentation PR or a passing isolated unit test is a partial increment.

## 8. Immediate remediation and parallel execution order

Run work in parallel only where module dependencies and file ownership allow it. Avoid multiple branches rewriting the same catalogue or shared app shell.

**Foundation and governance**
- Reconcile PLT-002 lifecycle API with existing tenant registry and MAC grants.
- Complete PLT-003 storage/service/MAC/Vercel sync; keep secret material outside the registry.
- Complete PLT-004 feature policy persistence, trusted context, cache semantics and MAC controls.
- Complete PLT-006 tenant/institution persistence and cross-domain formatting.
- Finish PLT-001 and IAM-001..006 including production IdP, MFA, RBAC/ABAC coverage and tenant-negative tests.

**Academic and learning**
- Close admissions-to-student handoff and enrollment lifecycle.
- Complete academic organization, progression and timetable integrations.
- Advance course content, learning activities, assignment submission, grade aggregation, moderation and result publication.
- Complete student/staff/faculty records and document lifecycle.

**Finance, library and communication**
- Implement ledger-first finance and provider-neutral payments with reconciliation.
- Complete library catalog, circulation, holds, fines and digital entitlements.
- Complete announcements, audience rules, templates, preferences and external delivery.

**Platform operations and ecosystem**
- Complete MAC and MAD vertical slices against authoritative APIs.
- Provider adapters, webhooks, durable jobs, telemetry, backups, restore and incident processes.
- Developer APIs, credentials, SDKs and extension lifecycle.
- Offline cache, durable queue, synchronization/conflict policies and device registration.
- Reporting, exports and permission-aware search.

**Frontend operationalisation**
- Treat the whole frontend as the target: each catalogue module needs a real route/workspace, API contract, permission-aware action set, responsive layout and empty/error/loading/conflict states.
- Preserve the approved ULMS visual language: clean professional multi-card, multi-tabbed responsive UI.
- Use WCAG 2.2 as the accessibility target and add keyboard/screen-reader checks to regression coverage.
- No fake success states, hard-coded institutional data or UI controls without real API behavior.

## 9. Current audit limitations

- Repository inventory is a point-in-time tree inspection at the commit SHAs above.
- Open PRs are not included in the main-branch module totals. Each must be reviewed at its exact head SHA and CI result before integration.
- This audit does not assert that all CI workflows were run, that all tests pass, that the connected Atlas cluster is available, or that a deployment is production-ready.
- Licence and standards links are research references; legal conformance, certification and jurisdiction-specific compliance require separate verification.

## 10. Authoritative update rule

Update the canonical catalogue, frontend coverage matrix, traceability matrix, live acceptance register, roadmap, module docs and source/licence register together whenever their evidence changes. Preserve all 91 IDs and dependencies. Keep repository-specific code/CI evidence separate between the two repositories. Never mark a module complete from documentation status alone.


## 11. Open pull-request inventory at the follow-up scan

**Snapshot:** 2026-12-20; 67 open pull requests returned by the connected repository search, including research and platform work. These are unmerged contributions, not verified modules. Titles can represent separate stages (contract, API, UI, tests, docs) or overlapping work; inspect each PR's exact diff and head SHA before consolidation.

| PR | Title | Link |
|---:|---|---|
| #772 | docs(research): global ecosystem and implementation audit | https://github.com/developulms/ulms/pull/772 |
| #773 | feat(mad-002): add tenant onboarding visibility to MAD | https://github.com/developulms/ulms/pull/773 |
| #758 | feat(plt-002): define tenant lifecycle transition policy | https://github.com/developulms/ulms/pull/758 |
| #711 | feat(plt-003): add versioned platform configuration registry foundation | https://github.com/developulms/ulms/pull/711 |
| #710 | feat(plt-006): add regional settings and formatting foundation | https://github.com/developulms/ulms/pull/710 |
| #766 | feat(com-001): mount tenant announcement management workspace | https://github.com/developulms/ulms/pull/766 |
| #761 | feat(com-001): implement tenant-scoped announcement API lifecycle | https://github.com/developulms/ulms/pull/761 |
| #762 | feat(ppl-001): implement tenant-scoped student profile API | https://github.com/developulms/ulms/pull/762 |
| #767 | feat(fin-007): add deterministic reconciliation matching policy | https://github.com/developulms/ulms/pull/767 |
| #757 | feat(ana-003): validate secure scheduled report export jobs | https://github.com/developulms/ulms/pull/757 |
| #760 | feat(ppl-001): add tenant-safe student profile contract | https://github.com/developulms/ulms/pull/760 |
| #759 | feat(com-001): add tenant-safe announcement publishing contract | https://github.com/developulms/ulms/pull/759 |
| #756 | docs(aca-007): define academic progression acceptance contract | https://github.com/developulms/ulms/pull/756 |
| #755 | docs(fin-007): define finance reconciliation acceptance contract | https://github.com/developulms/ulms/pull/755 |
| #723 | feat(rec-002): add permissioned independent grade review queue | https://github.com/developulms/ulms/pull/723 |
| #709 | feat(offline): add deterministic synchronization conflict policy | https://github.com/developulms/ulms/pull/709 |
| #708 | feat(offline): add durable tenant-scoped synchronization queue | https://github.com/developulms/ulms/pull/708 |
| #744 | feat(mad-001): add platform health snapshot policy | https://github.com/developulms/ulms/pull/744 |
| #743 | feat(mac-002): add governed platform configuration policy | https://github.com/developulms/ulms/pull/743 |
| #741 | feat(dev-002): add tenant-scoped API credential policy | https://github.com/developulms/ulms/pull/741 |
| #742 | feat(lrn-008): add course discussion and moderation policy | https://github.com/developulms/ulms/pull/742 |
| #686 | Advance the ULMS 91-module programme in parallel | https://github.com/developulms/ulms/pull/686 |
| #736 | feat(ana-002): add governed analytics metric definitions | https://github.com/developulms/ulms/pull/736 |
| #734 | feat(dev-001): add versioned developer API contract policy | https://github.com/developulms/ulms/pull/734 |
| #739 | feat(fin-005): add scholarship and waiver proposal policy | https://github.com/developulms/ulms/pull/739 |
| #740 | feat(fin-006): add refund request and approval policy | https://github.com/developulms/ulms/pull/740 |
| #735 | feat(lib-005): add overdue library fine assessment policy | https://github.com/developulms/ulms/pull/735 |
| #733 | feat(fin-003): add provider-neutral payment attempt policy | https://github.com/developulms/ulms/pull/733 |
| #730 | feat(ppl-005): add people document metadata policy foundation | https://github.com/developulms/ulms/pull/730 |
| #729 | test(lrn-004): advance assignment submission acceptance | https://github.com/developulms/ulms/pull/729 |
| #728 | feat(fin-002): establish balanced student ledger policy foundation | https://github.com/developulms/ulms/pull/728 |
| #727 | docs(mac-001): define tenant administration console acceptance | https://github.com/developulms/ulms/pull/727 |
| #726 | docs(mac-005): reconcile demo-data lifecycle foundation and acceptance gaps | https://github.com/developulms/ulms/pull/726 |
| #721 | feat(ops-001): start tenant-aware background job orchestration | https://github.com/developulms/ulms/pull/721 |
| #725 | docs(rec-003): reconcile results publication implementation status | https://github.com/developulms/ulms/pull/725 |
| #722 | feat(rec-001): append immutable attributed grade entry history | https://github.com/developulms/ulms/pull/722 |
| #724 | feat(off-002): add tenant-partitioned IndexedDB persistence | https://github.com/developulms/ulms/pull/724 |
| #720 | feat(com-004): start localized communication templates | https://github.com/developulms/ulms/pull/720 |
| #719 | feat(ppl-004): add staff assignments and availability policy | https://github.com/developulms/ulms/pull/719 |
| #718 | feat(rec-005): add integrity-protected transcript snapshots | https://github.com/developulms/ulms/pull/718 |
| #717 | feat(ppl-002): add staff and faculty profile domain policy | https://github.com/developulms/ulms/pull/717 |
| #716 | feat(aca-007): add academic progression policy evaluator | https://github.com/developulms/ulms/pull/716 |
| #715 | feat(ppl-003): add effective-dated academic responsibilities policy | https://github.com/developulms/ulms/pull/715 |
| #714 | feat(com-005): add user communication preference policy | https://github.com/developulms/ulms/pull/714 |
| #713 | feat(plt-004): add scoped feature flag policy evaluator | https://github.com/developulms/ulms/pull/713 |
| #712 | feat(aca-008): add weekly timetable conflict engine | https://github.com/developulms/ulms/pull/712 |
| #705 | feat(offline): add tenant-isolated IndexedDB persistence foundation | https://github.com/developulms/ulms/pull/705 |
| #706 | feat(library): add tenant-scoped reservations and hold queues | https://github.com/developulms/ulms/pull/706 |
| #702 | feat(library): add tenant-scoped circulation and loans | https://github.com/developulms/ulms/pull/702 |
| #707 | feat(finance): add versioned tenant fee schedules | https://github.com/developulms/ulms/pull/707 |
| #703 | feat(search): add tenant-scoped cross-domain discovery | https://github.com/developulms/ulms/pull/703 |
| #704 | feat(library): add tenant-scoped digital resource access and workspace | https://github.com/developulms/ulms/pull/704 |
| #701 | feat(offline): add tenant-scoped IndexedDB local persistence | https://github.com/developulms/ulms/pull/701 |
| #700 | security(auth): enforce MFA step-up for privileged platform routes | https://github.com/developulms/ulms/pull/700 |
| #699 | feat(library): add tenant-scoped digital library resources | https://github.com/developulms/ulms/pull/699 |
| #698 | feat(ops): add durable background worker orchestration daemon | https://github.com/developulms/ulms/pull/698 |
| #697 | feat(analytics): start ANA-001 institutional reporting framework | https://github.com/developulms/ulms/pull/697 |
| #696 | feat(learning): deliver LRN-003 learning activities and resources | https://github.com/developulms/ulms/pull/696 |
| #695 | feat(learning): start LRN-002 versioned course content | https://github.com/developulms/ulms/pull/695 |
| #694 | feat(learning): start LRN-006 assignment gradebook | https://github.com/developulms/ulms/pull/694 |
| #693 | feat(comms): start COM-004 localized template versioning | https://github.com/developulms/ulms/pull/693 |
| #692 | feat(library): mount responsive catalog workspace | https://github.com/developulms/ulms/pull/692 |
| #691 | feat(comms): start COM-002 audience targeting and segmentation | https://github.com/developulms/ulms/pull/691 |
| #689 | feat(learning): start LRN-001 course learning workspace | https://github.com/developulms/ulms/pull/689 |
| #687 | feat(library): start LIB-001 tenant-scoped catalog and holdings | https://github.com/developulms/ulms/pull/687 |
| #690 | feat(library): mount searchable catalog workspace | https://github.com/developulms/ulms/pull/690 |
| #688 | feat(comms): start COM-002 audience targeting and segmentation | https://github.com/developulms/ulms/pull/688 |

Treat this list as a work queue, not as 67 completed deliverables. Before merge: review dependency compatibility, duplicate/overlapping changes, security boundaries, migrations, tests, documentation and CI at the exact head commit. Preserve useful changes when closing duplicates and avoid parallel edits to shared catalogues or app-shell files.


## Follow-up repository reconciliation and research refresh — 2026-12-21

- Rechecked the open-PR inventory: 66 open PRs were returned before consolidation. PR #773 (MAD-002 tenant onboarding visibility) was closed as a duplicate delivery branch after comparing its branch tree with PR #772. The MAD-002 API, service, frontend contract, dashboard, tests and acceptance-document blobs were byte-identical across the two branches. PR #772 retains those changes plus the broader research, module-catalogue and traceability updates. The catalogue/test files differ intentionally because #772 carries the newer proposed programme status baseline. No MAD-002 implementation was discarded. After closing #773, a later check found that #699 had been inadvertently closed during a same-head duplicate review; it was immediately reopened after confirming its base (`feature/ana-001-institutional-reporting`) differs from #704's base (`execution/91-module-planned-delivery-20261220`). Both stacked integration paths are preserved. The current observed open-PR count after these corrections is 65; the 67-row table above remains a historical snapshot, not a current count.
- PR #772 (global ecosystem research and implementation audit) was merged into main on 2026-12-20. Its research/source-register changes and merged catalogue baseline are now repository content, not pending branch-only work. The merged research remains an evidence and design reference; it does not certify external standards conformance or whole-module completion.
- Updated global research with Frappe Learning's 2026 product update: proctored quizzes, sequential lesson gates, scheduled assessment windows, Google Meet live classes, audio/video assignments and course import/export. Treat these as workflow requirements to evaluate, not source code to transplant.
- Fresh official 1EdTech references confirm Edu-API as the higher-education enterprise data exchange target, LTI 1.3 as the secure tool-launch integration foundation, and CLR 2.0 as a portable learner-record standard. Standards support and certification must not be claimed without implementation and formal conformance evidence.

Sources checked 2026-12-21: https://frappe.io/blog/frappe-learning/frappe-learning-in-2026 ; https://docs.frappe.io/learning/introduction ; https://www.1edtech.org/standards/edu-api ; https://www.1edtech.org/standards/lti ; https://www.1edtech.org/standards/clr

- Duplicate review guardrail reinforced: identical head commits do not make pull requests duplicates when their base branches differ. Preserve stacked PRs until their ancestry and base-branch integration purpose have been reviewed.


## Global research expansion — 2026-12-21

### Higher-education strategy and institutional interoperability

EDUCAUSE's 2026 work on the integrated institution emphasizes interoperability as an institutional strategy, not merely a collection of point-to-point integrations. ULMS should maintain canonical, governed data definitions for people, organizations, courses, enrollments, outcomes, credentials, finance and institutional reporting. Build versioned adapters around these domain boundaries; avoid uncontrolled direct database coupling between modules. Treat data quality, lineage, consent, retention, access purpose and stewardship as part of the integration contract. This is also a prerequisite for trustworthy AI and analytics.

Research: https://www.educause.edu/content/2026/the-integrated-institution-a-guide-to-interoperability-for-student-success

### AI in higher education and assessment integrity

EDUCAUSE's 2026 Teaching and Learning Horizon Report identifies AI's impact on assessment, instructional design, academic support and student-faculty relationships. ULMS should therefore design AI capabilities as governed assistive services, not autonomous authorities over academic outcomes. Candidate controls include:
- human review and appeal for consequential grading, progression, admissions and student-risk decisions;
- provenance and disclosure for AI-assisted content, feedback and generated assessment material;
- assessment designs that can capture process, drafts, oral demonstration, practical performance and authentic evidence, not only final text;
- explicit institutional policy, learner notice, permitted-use settings and accommodation pathways;
- data minimization, tenant-scoped retrieval, retention controls, evaluation for bias and quality, and auditable model/prompt/version metadata;
- isolation of AI-generated recommendations from authoritative academic records until an authorized human approves them.

Research: https://library.educause.edu/resources/2026/5/2026-educause-horizon-report-teaching-and-learning-edition

### Security and accessibility baselines

- OWASP ASVS 5.0.0 is a current, versioned requirements baseline for web applications and APIs. Translate applicable controls into testable security acceptance checks; do not claim certification merely by referencing the standard. https://asvs.owasp.org/
- NIST SP 800-207 describes zero-trust principles: no implicit trust based on network location or asset ownership; authenticate and authorize subjects/devices before access to each resource. Apply this to MAC/MAD, workers, integrations, device sessions and tenant APIs. https://csrc.nist.gov/pubs/sp/800/207/final
- WCAG 2.2 is the current W3C Recommendation baseline to target for the entire responsive interface, including focus visibility, target size, accessible authentication, keyboard support, error identification, contrast and assistive-technology semantics. https://www.w3.org/TR/WCAG22/

### MongoDB-native transaction and tenancy implications

MongoDB documents multi-document ACID transactions for replica sets and sharded clusters; standalone deployments do not provide this transaction capability. Production acceptance for ULMS workflows that coordinate domain records, audit and outbox writes must therefore run against a replica-set or sharded test topology with explicit transaction and retry behavior. MongoDB's multi-tenant guidance distinguishes shared collections with application-enforced tenantId isolation from database-per-tenant models for different scale/isolation needs; it explicitly warns against collection-per-tenant in one database. ULMS should keep tenant context mandatory in repositories, indexes, unique constraints, async jobs, cache keys, search, exports and event consumers, and document when a dedicated database/cluster tier is justified.

References: https://www.mongodb.com/docs/manual/core/transactions/ ; https://www.mongodb.com/docs/atlas/build-multi-tenant-arch/

### Additional architecture acceptance implications

| Cross-cutting area | Required ULMS evidence |
|---|---|
| Interoperability | Versioned schemas, adapter contracts, conformance fixtures, replay/idempotency and mapping tests |
| AI governance | Human approval boundaries, source provenance, tenant-safe retrieval, evaluation, disclosure and audit |
| Assessment integrity | Accommodation-aware controls, event provenance, moderation, appeal and alternate assessment modes |
| Accessibility | WCAG 2.2 automated checks plus keyboard and assistive-technology manual testing |
| Zero trust | Per-request authorization, short-lived credentials, device/session posture where appropriate, no implicit worker privilege |
| MongoDB transactions | Replica-set integration tests, bounded transactions, retry-safe idempotency, transactional outbox and failure rollback |
| Data governance | Data owners, definitions, lineage, retention, lawful purpose, quality checks and export controls |
| PWA/offline | Durable local queue, tenant partitioning, stale authorization rejection, conflict review and foreground retry fallback |

These are research-derived acceptance requirements and design recommendations, not claims that ULMS already conforms to these standards or has completed the corresponding modules.


## Live repository checkpoint — 2026-12-21 (post-policy merge refresh)

- Main snapshot at the time of this refreshed audit: `d2a28f2377034f59d1ec2e4e17b34b5b05d5deb3`; 962 tree entries / 902 files, 270 frontend source-tree files, 222 API source-tree files, 144 API test files and 225 documentation files.
- Canonical module split: 91 total; 32 In progress; 59 Planned; 0 whole modules fully implemented and accepted; 0 verified. The exact in-progress identifiers are enumerated in §4.2.
- PR #803–#819 merged catalogue/research, telemetry, provider adapter, repository parity, health-alert, privileged-access and secret-reference increments; exact merge commits and remaining gaps are recorded in the current repository refresh at the top of this document.
- The open-PR queue is dynamic. The 2026-12-20 inventory in §11 is a historical snapshot, not a current queue count.


## Global research refresh — official standards checked 2026-12-21

This update supplements the platform and interoperability research above with current official standards references. These are implementation targets, not claims of ULMS certification or conformance.

### Higher-education interoperability and assessment

- **Edu-API:** prioritize this higher-education enterprise-data standard for organization, course, enrollment and outcome exchange between SIS, LMS and campus applications. Keep canonical ULMS domain models behind versioned adapters rather than coupling institutional systems directly to MongoDB collections.
- **LTI 1.3 / LTI Advantage:** use the OAuth 2.0/JWT-based security model for third-party tool launch and supported assignment/grade services. Validate issuer, audience, deployment, key rotation, replay protections, resource-link context and tenant mapping.
- **QTI 3.0 / 3.0.1:** target portable assessment items, tests, response processing and result reporting. Import/export needs schema validation, safe package handling, accessibility fixtures and deterministic scoring tests.
- **Caliper Analytics:** adopt interoperable event vocabularies for learning activities while retaining ULMS event identity, tenant scope, provenance and privacy rules.
- **CASE:** exchange competency frameworks, learning outcomes and rubric criteria with explicit versioning and stable identifiers.
- **Open Badges 3.0 and CLR 2.0:** support verifiable achievements and learner-controlled portable records, including issuer trust, signature verification, revocation/status checks and consent-aware disclosure.
- **OneRoster 1.2:** provide as an optional adapter for partners that use it; do not treat it as a substitute for higher-education-oriented Edu-API.

Official references:
- https://standards.1edtech.org/
- https://www.1edtech.org/standards/lti
- https://www.1edtech.org/standards/edu-api
- https://www.imsglobal.org/spec/qti/v3p0/impl
- https://www.1edtech.org/standards/details
- https://www.imsglobal.org/spec/ob/v3p0
- https://www.1edtech.org/standards/clr

The 1EdTech standards portal describes Edu-API as higher-education academic enterprise data exchange, LTI as secure tool integration, QTI as assessment exchange, Caliper as learning analytics, and CLR as a portable learner record. The current Open Badges 3.0 specification release was issued in June 2026. Formal conformance must be demonstrated against the exact specification and certification process; merely implementing a subset is not certification.

### Comparative platform research and reuse policy

Continue benchmarking Moodle, Open edX, Sakai, Canvas and Frappe Education for course delivery, assessment, gradebooks, authoring, student lifecycle, finance, attendance, extensibility, institutional workflows and partner integrations. The intended ULMS architecture remains the approved React/Vite/Tailwind + NestJS/Fastify + MongoDB-native platform with dedicated domain workspaces and shared platform services. Do not transplant code without reviewing each exact repository's license, dependency tree, security posture and compatibility. Use documented patterns and independently implemented functionality when license obligations are unclear.

### Security, accessibility and privacy acceptance

- **OWASP ASVS 5.0.0:** map applicable verification requirements to API, frontend, session, upload, secrets, audit and privileged-operation tests. https://asvs.owasp.org/
- **NIST SP 800-207:** apply zero-trust principles to human users, devices, service identities, workers, integrations and every privileged MAC operation. Network location alone must not grant trust. https://csrc.nist.gov/pubs/sp/800/207/final
- **WCAG 2.2:** apply accessible names, keyboard operation, focus visibility, target sizing, error identification, accessible authentication and assistive-technology testing across all workspaces. https://www.w3.org/TR/WCAG22/
- **GDPR:** design purpose limitation, data minimisation, accuracy, retention limitation, security and data-subject rights into tenant and institutional workflows. https://eur-lex.europa.eu/eli/reg/2016/679/oj

### MongoDB-native architecture and operational evidence

Continue using MongoDB replica-set integration tests for workflows that commit domain state, audit evidence and outbox events atomically. Enforce trusted tenant context in repository filters, unique indexes, transactions, background jobs, cache keys, search, exports and event consumers. Shared-collection tenancy requires strict application-level tenant partitioning and negative cross-tenant tests; database-per-tenant may be considered for justified isolation tiers. Avoid collection-per-tenant proliferation. Production acceptance additionally requires tested failover, backup/restore, key/secret rotation, migration rollback strategy and disaster recovery.

References: https://www.mongodb.com/docs/manual/core/transactions/ and https://www.mongodb.com/docs/atlas/build-multi-tenant-arch/

### Research-to-delivery implications

| Priority | Research-derived requirement | ULMS evidence expected |
|---|---|---|
| Highest | Trusted identity and tenant isolation | OIDC/SAML federation tests, lifecycle provisioning, cross-tenant denial tests, privileged step-up |
| Highest | Durable institutional transactions | Replica-set tests for domain + audit + outbox commit/rollback and retry/idempotency |
| High | Education interoperability | Versioned Edu-API/LTI/QTI/Caliper adapters and conformance fixtures |
| High | Academic record integrity | Human approval, immutable history, transcript provenance, appeal and correction workflows |
| High | MAC/MAD governance | Scoped control plane, audited configuration, service telemetry, alerts and tenant onboarding evidence |
| High | Offline trust | Tenant/user-partitioned persistence, authorization expiry, replay/idempotency and human conflict review |
| High | Accessibility | WCAG 2.2 automated and manual browser/assistive-technology acceptance |
| High | AI governance | Human review for consequential decisions, tenant-safe retrieval, source provenance, disclosure and audit |

These recommendations extend the acceptance checklist; they do not change the approved ULMS product architecture or imply that any unaccepted module is complete.


## Current repository and global research refresh — 2026-12-21 (after PR #824)

**Verified repository heads at refresh:**
- Development repository `developulms/ulms` main: `fba4246d85c89c680670239308c503103f23354c` (PR #824, IAM-002 privileged MFA step-up foundation registration).
- Recovered repository `helloinnovators4/ulms` main: `51946f071973dfa5148fb392eba4d69138344cf1` (PR #301, parity inventory refresh).
- The current canonical module catalogue and frontend catalogue source contain 91 atomic modules across 16 workstreams: **36 In progress, 55 Planned, 0 fully implemented, 0 verified**. These are programme status labels; the In progress category includes partial work and is not a completion count.
- The latest module catalogue and README are authoritative over older point-in-time totals in earlier sections. Preserve historical snapshots as historical records; do not silently rewrite their original dates.
- The two repositories remain separate histories. The previously recorded recursive path comparison (902 development paths, 488 recovered paths, 91 shared paths, 811 development-only, 397 recovered-only) is a path inventory only, not semantic equivalence or proof that the original source has been fully reconciled.

### New and reaffirmed global research findings

#### Higher-education interoperability and credentials

- **Edu-API** is the higher-education-oriented 1EdTech enterprise data exchange target for organization, course, enrollment and related institutional records. Model it as a versioned provider/consumer adapter, not a one-off point-to-point integration. https://www.1edtech.org/standards/edu-api
- **LTI 1.3 / LTI Advantage** is the secure launch and learning-tool integration pattern. Prioritize issuer/audience validation, OIDC login initiation, signed JWT validation, key rotation, deployment registration, scoped services and assignment/grade service authorization. https://www.1edtech.org/standards/lti
- **QTI 3**, **Caliper Analytics**, **CASE**, **Common Cartridge**, **Open Badges 3.0** and **Comprehensive Learner Record** should be separate versioned adapters/contracts with conformance fixtures and explicit support profiles. Do not claim certification from partial compatibility. https://standards.1edtech.org/
- W3C **Verifiable Credentials Data Model 2.0** is a Recommendation; the 2.1 document surfaced in current research is a Working Draft, not a stable production baseline. Credential issuance/verification must include issuer trust, proof validation, status/revocation, holder consent and selective disclosure. https://www.w3.org/TR/vc-data-model-2.0/ and https://www.w3.org/TR/2026/WD-vc-data-model-2.1-20261129/
- OneRoster remains a useful optional partner adapter where required, but is primarily oriented to K–12; it is not a replacement for the higher-ed Edu-API target. https://standards.1edtech.org/oneroster/specifications/standards/v1p2

#### Open-source university ecosystem references

- **Moodle**: course activity, assessment, gradebook and plugin lifecycle workflows; use as a behavior reference and evaluate its GPL obligations before any source reuse.
- **Open edX**: documented modular platform, independently deployed applications and React micro-frontends; reuse the architectural lessons without importing its Django backend or changing the approved ULMS stack. https://docs.openedx.org/en/latest/developers/references/developer_guide/architecture.html
- **Sakai and Canvas**: higher-education course-site, assessment, collaboration, gradebook and API behavior references. Review exact repository licenses and dependencies before code reuse.
- **FOLIO**: modular cloud-native library-services platform reference for acquisitions, cataloguing, circulation and electronic-resource workflows. https://docs.folio.org/docs/about-folio/
- **Koha**: mature integrated library workflow reference, including MARC 21, circulation, cataloguing, acquisitions and offline circulation; use standards and workflow insights rather than assuming it should become a required ULMS runtime dependency. https://koha-community.org/about/
- **DSpace**: institutional repository and durable scholarly/digital asset preservation reference, with REST, OAI-PMH and SWORD integration patterns. https://dspace.org/ and https://github.com/DSpace/DSpace
- **Frappe Education / ERPNext**: student lifecycle, fees, attendance, scheduling and institutional ERP workflow reference. Verify the precise licence of each repository and dependency at the version considered.

Adoption rule: prefer standards, documented workflows, narrowly scoped libraries and independently implemented adapters. Before any code or package reuse, record exact source URL, commit/tag, SPDX licence, transitive dependencies, maintenance/security state, compatibility, attribution obligations and tenant/session isolation impact. No wholesale framework substitution or unreviewed code copying.

#### Security, privacy, accessibility and software supply chain

- **NIST CSF 2.0** supplies a governance/risk outcome taxonomy; use it to organize ULMS risk ownership, protect/detect/respond/recover evidence and institutional control mapping. https://www.nist.gov/publications/nist-cybersecurity-framework-csf-20
- **OWASP ASVS 5.0** should map security requirements to API and browser tests, especially authentication, authorization, session management, validation, file handling, cryptography, logging and administrative functions. https://asvs.owasp.org/
- **NIST SP 800-207** remains the zero-trust architecture reference: authorize each request based on verified identity, device, resource and policy context; do not trust a network location or browser-supplied tenant claim. https://csrc.nist.gov/pubs/sp/800/207/final
- **GDPR** design requirements include lawfulness/transparency, purpose limitation, data minimisation, accuracy, storage limitation, integrity/confidentiality and accountable processing. Map these to each data domain, retention schedule, export, correction, erasure/legal-hold and processor integration. https://commission.europa.eu/law/law-topic/data-protection/information-business-and-organisations/principles-gdpr_en
- **WCAG 2.2** is the accessibility baseline for the entire responsive/PWA frontend, including keyboard/focus behavior, target size, authentication, accessible errors, reflow and manual assistive-technology checks. Automated checks alone are insufficient. https://www.w3.org/TR/WCAG22/
- **OpenTelemetry** is a vendor-neutral framework for correlated traces, metrics and logs, not a storage/dashboard backend. Use consistent trace context across API, workers, outbox, integrations and MongoDB operations, with privacy-safe attributes and tenant-aware access controls. https://opentelemetry.io/docs/what-is-opentelemetry/
- **SLSA** provides a software supply-chain integrity framework. Build toward signed provenance, controlled build identities, dependency pinning, artifact integrity and reproducible release evidence. https://slsa.dev/

### Research-to-delivery work packages (parallel, dependency-aware)

| Work package | Scope to advance | Minimum evidence before acceptance |
|---|---|---|
| Interoperability gateway | Edu-API, LTI 1.3, QTI, Caliper, CASE, Common Cartridge, Open Badges/CLR and optional OneRoster adapters | Versioned schemas, issuer/tenant trust, conformance fixtures, replay/idempotency and partner sandbox tests |
| Academic lifecycle completion | Academic periods, programme/course/offerings, admissions, enrollment, scheduling, attendance, assessment, results, transcript and progression | Full learner journey, race/rollback tests, immutable decision provenance and human appeal/correction |
| Finance and payments | Fee policy, ledger, payment provider abstraction, receipts, reconciliation, refund and scholarship approval | Double-entry invariants where applicable, idempotency, maker-checker controls, settlement and replica-set acceptance |
| Library and research | Cataloguing, holdings, circulation, digital resources, institutional repository, research outputs and identifiers | MARC/OAI-PMH/SWORD/ORCID/ROR interoperability where relevant, rights/retention and tenant isolation |
| People and institutional services | Student/staff profiles, responsibilities, documents, facilities, student support and communications | Role-scoped records, lifecycle ownership, consent/retention and complete UI/API workflows |
| MAC/MAD control plane | Tenant provisioning, configuration, policy, secrets, integrations, infrastructure, demo data, service health, capacity, finance and alerts | Step-up + grants, immutable audit, transactional changes, operational telemetry and tested recovery |
| Offline and devices | Installability, IndexedDB partitioning, sync queue, conflict policy, device registration and revocation | Expiring authorization, replay safety, conflict review, offline tenant separation and browser/device tests |
| Developer and ecosystem | API gateway, SDKs, partner onboarding, webhooks, marketplace, billing/entitlements and hosting orchestration | Versioned contracts, scopes/quotas, signed webhooks, credential rotation and provider conformance |
| Operations and analytics | Worker orchestration, OpenTelemetry, SLOs, alert state, backups, restore, DR, reporting, search and governed AI | Measured SLOs, tested restore/DR, lineage, privacy-safe telemetry, cohort suppression and human oversight |
| Frontend completeness | Every one of the 91 module workspaces within the approved modular/card/tab design | Traceable route + real API + permission-aware states + loading/empty/error states + WCAG checks + browser E2E |

### Current execution guardrails

1. Continue parallel delivery on independent modules, but serialize changes to shared catalogue, migration registry, route resolver, shared auth and common UI files to avoid merge races.
2. Select work by dependency readiness and highest shared-platform leverage; do not create isolated mock workflows for modules whose persistence, policy and APIs do not exist.
3. For each module, track separately: specification, UI, API, persistence/migration, authorization, audit/outbox, integration, automated tests, live replica-set tests, browser E2E, operations and documentation.
4. Keep module status In progress until all module-specific acceptance criteria pass. A green CI run proves only the checks actually run on that exact commit.
5. Reconcile open PRs against current main before merging. Require exact-head typecheck, build, unit/integration tests, CodeQL, dependency review and governance. Never merge drafts or bypass failed required checks.
6. Continue original-repository parity as a distinct workstream: compare semantic source files and history, preserve unique recovered work, resolve case-sensitive path collisions and record each file's keep/port/merge/defer disposition.
7. Preserve MongoDB-native implementation, React/TypeScript/Vite/Tailwind, NestJS/Fastify, approved workspace design, MAC/MAD and synthetic-only non-production demo data.

This refresh adds research and delivery direction only. It does not mark any module complete, certify any standard, or claim production readiness.
