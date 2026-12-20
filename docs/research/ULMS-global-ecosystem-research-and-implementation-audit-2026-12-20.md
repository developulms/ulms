# ULMS global ecosystem research and repository implementation audit

**Research and audit date:** 2026-12-20  
**Repository audited:** `developulms/ulms`, default branch `main`  
**Main tree commit:** `22877a71afde877ff0731845f74800f33ebf6cee`  
**Companion repository audited:** `helloinnovators4/ulms`, default branch `main`  
**Companion tree commit:** `b5d100f031a2a88eca2f6bf108a7c87e091813a9`

## 1. Executive conclusion

ULMS is being developed as a university-wide, multi-tenant digital campus ecosystem, not only as a learning management system. Its scope includes academic administration, learning, student and staff services, records, finance, library, communications, platform governance, integrations, developer services, offline/device capabilities, operations and analytics.

The current `developulms/ulms` repository has a substantial React frontend, NestJS/Fastify API, MongoDB-native migrations and domain services, security foundations, test suites and extensive documentation. However, the canonical 91-module catalogue on `main` records **12 modules In progress, 79 Planned, 0 Implemented and 0 Verified**. “In progress” includes partial domain slices and is not equivalent to production completion. The zero completed/verified counts are the honest programme-level result until every module's defined acceptance gates pass.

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

At the audited main commit:
- 861 tracked files in the recursive Git tree.
- 270 files under `apps/web/src/` (includes source and test assets).
- 210 files under `services/api/src/`.
- 132 files under `services/api/test/`.
- 208 files under `docs/`.
- 27 frontend source files with workspace/console/overview naming.
- The API has 51 numbered MongoDB migrations in the audited tree.
- Existing CI, CodeQL, dependency review, API container build and deployment workflow definitions are present in `.github/workflows/`.

These counts are inventory counts, not a claim that every file is production-complete or every test has passed.

### 4.2 Canonical programme status on main

The canonical `docs/modules/catalog.md` and mirrored 91-module catalogue record:
- 91 atomic modules across 16 workstreams.
- 12 In progress: PLT-001, PLT-005, IAM-003, IAM-004, ACA-001, ACA-003, ACA-004, ACA-005, ACA-006, LRN-005, COM-003, INT-003.
- 79 Planned.
- 0 Implemented.
- 0 Verified.

At the audited main commit this was the baseline split. This audit PR updates the live catalogue to **18 In progress / 73 Planned / 0 Implemented / 0 Verified**: PLT-002, PLT-003, PLT-004 and PLT-006 have evidence-backed parallel workstreams; REC-004 is tracked because the main branch already contains immutable result snapshots, release integrity, identity links and student academic-history access; and ACA-002 is tracked against the existing tenant-scoped academic organization hierarchy API/workspace rather than creating a duplicate hierarchy. No module is yet recorded as fully accepted and verified. Do not silently change the totals because an unmerged PR exists or a workspace is navigable.

### 4.3 Evidence-backed main-branch capabilities

The main-branch evidence and implementation files show partial or substantial foundations in:
- Tenant request context, AsyncLocalStorage and tenant-scoped Mongo collection boundaries.
- Authentication/session, OIDC credential resolution and token revocation components; production identity-provider configuration and end-to-end rollout still need verification.
- RBAC guards and ABAC policy evaluator; complete route/domain coverage remains outstanding.
- Platform admin grants, privileged step-up, platform audit read, demo-data inventory/approval/fixture APIs and MAD overview API.
- MongoDB migration runner, replica-set transaction foundations and transactional outbox/dispatcher.
- Academic calendar and term lifecycle, policy/revision/cancellation/restore, term dependencies and academic organization hierarchy.
- Curriculum, course catalogue, course offering, admissions and student enrollment API/workspace slices.
- Gradebook assessments, roster, score-entry, grading schemes, moderation history, immutable result snapshots and result-release foundations.
- Learning assignments and submission-related work.
- Tenant-scoped notifications/inbox and communications preference policy.
- Agent/conversation/tool/approval/worker subsystems with dedicated security and metering foundations.
- Frontend application shell, workspace routing, responsive workspaces, role navigation, MAC/MAD screens, device/PWA-related components, and extensive contract/accessibility tests.

These are capabilities with bounded scope. Their presence does not establish end-to-end acceptance of the associated catalogue module.

### 4.4 Known partial or unimplemented product areas

The catalogue marks all 79 remaining modules Planned. Important unclosed product areas include:
- Full admissions-to-student provisioning and end-to-end student lifecycle.
- Faculty/school/department administration beyond existing organization hierarchy.
- Academic progression and standing; timetable and room scheduling.
- Full learning-content lifecycle, activities, assignments/submissions, gradebook aggregation and attendance.
- Complete grade review/approval, official record management and transcript services.
- Student/staff/faculty profiles, responsibilities, assignments and people documents.
- Fee schedules, student ledger, payments, receipts, scholarships, refunds and reconciliation.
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

| Inventory | `developulms/ulms` main | `helloinnovators4/ulms` main |
|---|---:|---:|
| Recursive tracked files | 861 | 487 |
| Web source files | 270 | 98 |
| API source files | 210 (`services/api/src`) | 164 (`apps/api/src`) |
| API test files | 132 | Existing tests are co-located as `.spec.ts`; separate `apps/api/test(s)` count is 0 |
| Documentation files | 208 (`docs/`) | 191 (`DOCS/`) |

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
