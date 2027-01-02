# ULMS global ecosystem research and repository implementation audit

**Research and audit date:** 2026-12-21  
**Repository audited:** `developulms/ulms`, default branch `main`  
**Main tree commit:** `562790ed204d89c3876ae88c7211a2f5f514ad84`  
**Companion repository audited:** `helloinnovators4/ulms`, default branch `main`  
**Companion tree commit:** `6f76a2c41564bff5e755f0b0fb1cdced1a372f9b`

## Current repository refresh — 2026-12-21 (post-PR #825)

This is the latest verified checkpoint and supersedes earlier snapshots below. Older inventories and PR counts are retained as historical records, not current state.

- **Development main:** `598d1c4d089117738a3ec466473f852ba545d093`.
- **Recovered repository main:** `6f76a2c41564bff5e755f0b0fb1cdced1a372f9b`.
- **Canonical programme:** 91 atomic modules across 16 workstreams; **39 In progress, 52 Planned, 0 fully implemented and accepted, 0 verified**.
- **In-progress IDs:** PLT-001–PLT-006; IAM-001–IAM-008; ACA-001–ACA-007; LRN-005, LRN-007, LRN-008; REC-004; PPL-001; FIN-005, FIN-007; COM-003; MAD-002; INT-001, INT-002, INT-003; DEV-001; OFF-002; OPS-002, OPS-003, OPS-004; ANA-002. The exact canonical rows are the source of truth.
- **Open PR inventory:** 62 open PRs, all 62 drafts at this observation; no ready PRs. A draft branch is not a merged implementation.
- **Latest development tree:** 919 tracked files; 270 under `apps/web/src/`, 226 under `services/api/src/`, 149 under `services/api/test/`, 233 under `docs/`, 82 frontend files with workspace/console/dashboard naming and 58 numbered MongoDB migration files.
- **Cross-repository path comparison:** 919 development files, 488 recovered files, 91 shared paths, 828 development-only paths, 397 recovered-only paths, 1,316 distinct paths. This is path-only evidence, not semantic parity.
- **PR #820:** merged research/audit/parity refresh (`8527de64f68ddac1a800f2da70911de82d880ede`).
- **PR #821:** merged IAM-001 authentication/session lifecycle increment (`b97d2a663ccdc6001b58b0aeb5f9ecc8342f9f08`): browser OIDC PKCE, verified tenant membership discovery/selection, authenticated session lookup and transactional token revocation/audit. Refresh rotation, idle/absolute expiry, account-wide invalidation, recovery and production IdP provisioning remain open.
- **PR #822:** merged INT-002 raw-body HMAC webhook verification foundation (`9b7b8b4fa5cc8935466013b774deced439570c70`): constant-time signature comparison, bounded timestamp freshness, strict header/envelope validation. HTTP receiver, trusted tenant secret resolution, durable idempotency and replica-set HTTP acceptance remain open.
- **PR #823:** merged IAM-006 tenant-bound user lifecycle policy (`79152f9d94d61b90ef71992f4186cd73c91c48c2`): bounded invitations, subject-only acceptance, suspension/reactivation, terminal deactivation, reason and optimistic-version controls. Invitation tokens, identity linking, persistence, authorization, audit and browser journeys remain open.
- **PR #824:** merged IAM-002 status/acceptance reconciliation (`598d1c4d089117738a3ec466473f852ba545d093`): signed OIDC ACR/AMR/auth_time and service-level privileged step-up with audited denials are present; provider enrollment/recovery, complete route inventory and live IdP acceptance remain open.
- **PR #825:** merged European higher-education interoperability research (`425f0bb4fbf6804d6780aea52550624a4f15a47a`): ELM, EDC, Erasmus Without Paper and European Student Card/ESC-R adapters mapped to ULMS workstreams.
- **PR #828:** merged OPS-004 backup/restore policy foundation (`598d1c4d089117738a3ec466473f852ba545d093`): immutable checksum-backed manifest, encryption-key reference, retention, tenant/platform scope, two-person approval, RPO and maintenance-window policy. Storage provider, KMS, scheduling, restore execution, drills and measured RPO/RTO remain outstanding.
- **PR #700:** closed as superseded, not merged. Its stale route-guard proposal was not carried forward because it would bypass service-level audited denials and referenced configuration/secret controllers no longer present on current main.
- **PRs #803–#819:** earlier catalogue, global research, OPS-002/OPS-003, INT-001, IAM-005/IAM-008 and parity increments remain merged; detailed commit history is retained in the earlier checkpoint below.

The strict acceptance gate remains unchanged: a policy helper, UI route, API slice, test subset, open PR or research document alone does not complete a whole module.

## 1. Executive conclusion

ULMS is being developed as a university-wide, multi-tenant digital campus ecosystem, not only as a learning management system. Its scope includes academic administration, learning, student and staff services, records, finance, library, communications, platform governance, integrations, developer services, offline/device capabilities, operations and analytics.

The current `developulms/ulms` repository has a substantial React frontend, NestJS/Fastify API, MongoDB-native migrations and domain services, security foundations, test suites and extensive documentation. However, the canonical 91-module catalogue on `main` records **39 modules In progress, 52 Planned, 0 fully accepted and 0 verified**. “In progress” includes partial domain slices and is not equivalent to production completion. The zero completed/verified counts are the honest programme-level result until every module's defined acceptance gates pass.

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

At development main `598d1c4d089117738a3ec466473f852ba545d093` (2026-12-21):
- **919 tracked files** in the recursive Git tree.
- 270 files under `apps/web/src/`.
- 224 files under `services/api/src/`.
- 147 files under `services/api/test/`.
- 230 files under `docs/`.
- 82 frontend files whose paths contain workspace, console or dashboard.
- 58 files under the numbered MongoDB migration directory.
- CI, CodeQL, dependency review, API image and repository governance workflows are present.

These are inventory counts only, not a production-completeness or quality score.


### 4.2 Canonical programme status on main

The canonical module catalog, UI catalogue, module register and frontend traceability matrix agree on:
- 91 atomic modules across 16 workstreams.
- **39 In progress:** PLT-001, PLT-002, PLT-003, PLT-004, PLT-005, PLT-006, IAM-001, IAM-002, IAM-003, IAM-004, IAM-005, IAM-006, IAM-007, IAM-008, ACA-001, ACA-002, ACA-003, ACA-004, ACA-005, ACA-006, ACA-007, LRN-005, LRN-007, LRN-008, REC-004, PPL-001, FIN-005, FIN-007, COM-003, MAD-002, INT-001, INT-002, INT-003, DEV-001, OFF-002, OPS-002, OPS-003, OPS-004 and ANA-002.
- **52 Planned.**
- 0 fully implemented and accepted; 0 verified.

“In progress” means a bounded, evidenced implementation slice exists or is actively being advanced. It does not mean that the whole module is accepted. The catalogue tests enforce 91 rows, 16 workstreams, 37/54 status split, dependency integrity and route coverage.


### 4.3 Evidence-backed main-branch capabilities

The main branch contains partial or substantial foundations across the ecosystem:

- **Platform and tenancy:** React/TypeScript/Vite/Tailwind application shell; NestJS/Fastify API; trusted tenant context, AsyncLocalStorage and tenant-scoped MongoDB repository boundaries; migration runner and replica-set transaction foundations.
- **Identity and privileged access:** OIDC Authorization Code + PKCE, signed identity-provider claim validation, tenant membership discovery/selection, token revocation, RBAC/ABAC foundations, platform-admin step-up using signed ACR/AMR/auth_time and transactional audit. IAM-001 now includes current-token logout/revocation; IAM-005 privileged grant policy; IAM-006 invitation/user lifecycle policy; IAM-008 metadata-only secret reference governance. Provider-managed MFA lifecycle, full session lifecycle, vault/workload identity integration and complete route coverage remain open.
- **Academic administration:** calendar and term lifecycle, policy/revision/cancellation/restore, term dependencies, organization hierarchy, curriculum, course catalogue, offerings, admissions and enrollment slices. Timetable/room scheduling and end-to-end student lifecycle remain open.
- **Learning and records:** assessment, assignment/submission, gradebook, moderation, immutable result snapshot and release foundations; attendance correction policy; course discussion and announcement workflow foundations; results/transcript and academic progression slices. Whole learning/records lifecycles remain incomplete.
- **Finance and people:** scholarship/waiver proposal and reconciliation policy foundations, student/staff profile and academic responsibility slices; ledger, billing, payments, receipts, refunds and full people records remain incomplete.
- **Library and communication:** catalogue/resource/circulation and communications workflow foundations; complete reservations/fines, digital entitlements, delivery providers and preference lifecycle remain open.
- **MAC/MAD:** platform grant inventory, hosting access, demo-data inventory/approval/fixture APIs, platform audit read, MAD overview and service health/alert policy foundations. Full tenant/configuration/security/integration control plane and complete operational/financial dashboards remain open.
- **Integrations and developer ecosystem:** INT-001 versioned provider adapter contract; INT-002 raw-body HMAC webhook verifier; transactional outbox/dispatcher; DEV-001 versioned API contract metadata; agent/tool/approval/worker foundations. Production provider registry/connectors, webhook intake/idempotency, gateway authorization, quotas, OpenAPI publication, SDKs and extension lifecycle remain open.
- **Operations and analytics:** OPS-002 privacy-safe structured HTTP telemetry, OPS-003 deterministic alert policy, OPS-004 immutable backup/restore manifest and two-person restore eligibility policy, ANA-002 governed metric definition and finance reconciliation policy.
- **Audit governance:** IAM-007 now has a versioned metadata-only event envelope, trusted actor/tenant fields, sensitive metadata rejection and a deterministic SHA-256 integrity digest. The digest is not a keyed tamper-proof chain; shared transactional writer, producer coverage, retention/legal hold, keyed/external anchoring and full audit search remain open. Distributed metrics/collectors, durable alert state, notifications/escalation, backup/restore, incident response, query execution, lineage and full MAD integration remain open.
- **Offline/device and frontend:** responsive domain workspaces, role navigation, PWA shell/device components and OFF-002 tenant/user-scoped IndexedDB persistence for approved read-only content, with TTL and integrity revalidation. Browser E2E, quota/migration, cross-tab coordination, durable writes, synchronization and conflict resolution remain open. Tenant-partitioned durable replay, conflict resolution, device registration and complete frontend workflows remain open.

All of the above are partial capabilities. A code path or screen is not proof of end-to-end module acceptance.


### 4.4 Known partial or unimplemented product areas

The current catalogue marks **52 modules Planned**. They include ACA-008; LRN-001–LRN-004 and LRN-006; REC-001–REC-003 and REC-005; PPL-002–PPL-005; FIN-001–FIN-004 and FIN-006; LIB-001–LIB-005; COM-001, COM-002, COM-004 and COM-005; MAC-001–MAC-005; MAD-001 and MAD-003–MAD-005; INT-004 and INT-005; DEV-002–DEV-004; OFF-001, OFF-003–OFF-005; OPS-001, OPS-005 and OPS-006; ANA-001, ANA-003 and ANA-004.

These planned items include full timetable/room scheduling, course learning workspace/content/activities/submissions/gradebook, grade entry/review/publication/transcript, staff/faculty profiles and assignments, finance ledger/payments/receipts/refunds, library holdings/digital access/circulation/holds/fines, announcements and audience/template preferences, MAC tenant/configuration/security/integration/demo-data consoles, MAD health/performance/capacity/finance/alerts, payment/hosting orchestration, developer credentials/SDK/extensions, offline persistence/synchronization/conflict/device registration, worker orchestration/backup/deployment/disaster recovery, and institutional reporting/exports/search.

The in-progress modules also remain partial until their listed acceptance evidence is met.


## 5. Recovered repository reconciliation

Both repositories remain evidence-bearing source repositories. The latest recursive tree comparison is:

| Inventory | `developulms/ulms` main | `helloinnovators4/ulms` main |
|---|---:|---:|
| Tracked files | **912** | **488** |
| Web source files | 270 (`apps/web/src`) | 98 (original frontend source tree) |
| API source files | 224 (`services/api/src`) | 164 (`apps/api/src`) |
| API test files | 147 (`services/api/test`) | Tests are largely co-located as `.spec.ts`; separate test directory count is 0 |
| Documentation files | 230 (`docs/`) | 201 (`DOCS/`) |

Path-level comparison: **91 shared paths**, of which **44 have identical Git blob hashes and 47 differ**; **828 development-only paths** and **397 recovered-only paths**. These figures compare paths and blob hashes only; they do not prove semantic, behavioral or security parity. Different directory conventions (`docs/` versus `DOCS/`) mean equivalent content may exist under different paths.

The original repository still contains valuable security, Gradebook, audit, replica-set acceptance and historical recovery evidence. The development repository contains the expanded 91-module catalogue, frontend workspaces, modular NestJS/Fastify API, MongoDB-native foundations and broader programme documentation. Neither tree is disposable.

**Required reconciliation method:**
1. Preserve both Git histories and all unique work until reviewed.
2. Inventory every old-only API/frontend/documentation path and map it to the current architecture.
3. Compare same-purpose files semantically, not only by path or filename.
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


## Live repository checkpoint — 2026-12-21 (post-PR #825)

- Latest main snapshot: `598d1c4d089117738a3ec466473f852ba545d093`; 919 files, 270 frontend source-tree files, 226 API source-tree files, 149 API test files and 233 documentation files.
- Canonical module split: 91 total; 39 In progress; 52 Planned; 0 whole modules fully implemented and accepted; 0 verified. The exact IDs are enumerated in §4.2.
- PRs #820–#825, #828, #833 and #839 are merged. IAM-007 is now In progress with a versioned audit-event envelope policy; shared transactional writer, full producer coverage, keyed/external tamper evidence and retention/legal hold remain outstanding. The current top-of-document checkpoint records exact merge commits and bounded acceptance gaps.
- The open-PR queue at this observation is 62, all draft. The 2026-12-20 table in §11 is historical, not the current queue.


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


### European higher-education interoperability profile

The European profile adds four relevant institutional integration families without changing ULMS's canonical domain model:
- **European Learning Model (ELM):** multilingual data vocabulary and application profiles for learning opportunities, qualifications, accreditation and credentials. Use versioned ELM adapters, preserve external identifiers and profile versions, and map national/institutional extensions explicitly.
- **European Digital Credentials for Learning (EDC):** issuer/viewer/wallet infrastructure for electronically sealed, verifiable credentials aligned to W3C Verifiable Credentials. Integrate approved diploma, transcript, micro-credential and certificate issuance/verification with learner-controlled disclosure and revocation/status checks.
- **Erasmus Without Paper (EWP):** partner API exchange for institutional agreements, student nomination, learning agreements, changes, arrival/departure and transcript-of-records. Keep ULMS as the institutional system of record and make partner callbacks idempotent and reconcilable.
- **European Student Card / ESC-R:** institution-governed student-card issuance and service directory adapter. Treat card identifiers as scoped external identifiers, never as login credentials; manage partner API tokens through MAC-governed secret references.

The detailed implementation map and acceptance requirements are saved in `docs/research/ULMS-European-higher-education-interoperability-research-2026-12-21.md`. Official references: https://europa.eu/europass/elm-browser/index.html ; https://europass.europa.eu/en/information-developers ; https://erasmus-plus.ec.europa.eu/european-student-card-initiative/ewp ; https://erasmus-plus.ec.europa.eu/european-student-card-initiative.


### AI governance and human agency — additional research

EDUCAUSE's 2026 Teaching and Learning Horizon Report identifies assessment and instructional design as areas reshaped by AI. UNESCO guidance stresses human agency and accountability. ULMS AI features should therefore remain assistive and auditable: consequential grading, progression, admissions and student-risk decisions require authorized human review and appeal; AI-generated content/feedback needs provenance and disclosure; retrieval must be tenant-safe and data-minimizing; model, prompt, version and source evidence must be auditable. Research: https://library.educause.edu/resources/2026/5/2026-educause-horizon-report-teaching-and-learning-edition and https://www.unesco.org/en/articles/guidance-generative-ai-education-and-research.


## Additional global research and parallel execution guidance — 2026-12-21

This supplement extends the current-main audit and keeps the approved ULMS stack unchanged.

### Research findings and adoption decisions

- **Higher-education interoperability:** prioritize versioned 1EdTech Edu-API for higher-education enterprise data, LTI 1.3/LTI Advantage for secure learning-tool launches, QTI 3 for assessment exchange, Caliper for learning events, CASE for competency frameworks, Common Cartridge for course portability, and Open Badges 3.0/CLR for portable achievements. Offer OneRoster 1.2 as a partner adapter where needed, not as the higher-ed core model. Standards portal: https://standards.1edtech.org/ ; Edu-API: https://www.1edtech.org/standards/edu-api ; LTI: https://www.1edtech.org/standards/lti .
- **Credentials:** W3C Verifiable Credentials Data Model 2.0 is a Recommendation; surfaced VC 2.1 is still a Working Draft. Production credential workflows must include issuer trust, proof validation, status/revocation, consent and selective disclosure. https://www.w3.org/TR/vc-data-model-2.0/ ; https://www.w3.org/TR/2026/WD-vc-data-model-2.1-20261129/ .
- **Learning platform references:** Moodle, Sakai and Canvas provide workflow references for course sites, assessment, gradebooks and collaboration. Open edX documents a modular platform with independently deployed applications and React micro-frontends; reuse the architectural lessons without importing its Django backend. https://docs.openedx.org/en/latest/developers/references/developer_guide/architecture.html .
- **Library/repository references:** FOLIO informs modular library-services workflows; Koha informs cataloguing, circulation, acquisitions, MARC and offline circulation; DSpace informs institutional repositories, preservation and OAI-PMH/SWORD integration. https://docs.folio.org/docs/about-folio/ ; https://koha-community.org/about/ ; https://dspace.org/ .
- **Security and governance:** map institutional risk ownership and controls to NIST CSF 2.0; map implementation checks to OWASP ASVS 5.0; apply NIST SP 800-207 zero-trust principles to people, devices, workers and integrations. https://www.nist.gov/publications/nist-cybersecurity-framework-csf-20 ; https://asvs.owasp.org/ ; https://csrc.nist.gov/pubs/sp/800/207/final .
- **Privacy and accessibility:** implement GDPR purpose limitation, minimisation, accuracy, storage limitation, integrity/confidentiality and accountability as domain-level requirements. WCAG 2.2 should be the frontend accessibility baseline, combining automation with manual keyboard, screen-reader and touch testing. https://commission.europa.eu/law/law-topic/data-protection/information-business-and-organisations/principles-gdpr_en ; https://www.w3.org/TR/WCAG22/ .
- **Operations and supply chain:** use OpenTelemetry for vendor-neutral correlated traces, metrics and logs across API, workers, outbox, integrations and MongoDB operations; it is an instrumentation/collection framework, not the backend itself. Adopt SLSA-style build provenance and artifact integrity controls. https://opentelemetry.io/docs/what-is-opentelemetry/ ; https://slsa.dev/ .

### Parallel work package register

| Work package | Delivery focus | Required acceptance evidence |
|---|---|---|
| Interoperability | Edu-API, LTI, QTI, Caliper, CASE, Common Cartridge, Open Badges/CLR and optional OneRoster | Versioned schemas, tenant/issuer trust, conformance fixtures, replay/idempotency and partner sandbox tests |
| Academic lifecycle | Programme, course, offerings, admissions, enrollment, scheduling, attendance, assessment, results, transcript and progression | Full learner journey, race/rollback tests, immutable decision provenance and appeal/correction workflows |
| Finance | Fee policy, ledger, provider-neutral payments, receipts, reconciliation, refunds and scholarship approvals | Balanced ledger invariants, idempotency, maker-checker controls, settlement and replica-set acceptance |
| Library and research | Cataloguing, holdings, circulation, digital resources, institutional repository and research outputs | MARC/OAI-PMH/SWORD/ORCID/ROR adapters where relevant, rights/retention and tenant isolation |
| People and services | Student/staff profiles, responsibilities, documents, facilities, support and communications | Role-scoped records, lifecycle ownership, consent/retention and complete UI/API workflows |
| MAC/MAD | Tenant provisioning, configuration, policy, secrets, integrations, infrastructure, demo data, health, capacity, finance and alerts | Step-up + grants, immutable audit, transactional changes, telemetry and recovery tests |
| Offline/device | Installability, IndexedDB partitioning, sync queue, conflict policy, device registration and revocation | Expiring authorization, replay safety, conflict review, tenant separation and browser/device tests |
| Developer ecosystem | API gateway, SDKs, partner onboarding, webhooks, marketplace, billing and hosting orchestration | Versioned contracts, scopes/quotas, signed webhooks, credential rotation and provider conformance |
| Operations/analytics | Workers, telemetry, SLOs, alerting, backup/restore, DR, reporting, search and governed AI | Measured SLOs, tested restore/DR, lineage, privacy-safe telemetry and human oversight |
| Whole frontend | All 91 module workspaces within the approved modular/card/tab design | Real API, permission-aware states, loading/empty/error states, WCAG checks and browser E2E; route presence alone is not completion |

### Execution guardrails

1. Continue independent modules in parallel; serialize shared catalogue, migration registry, route resolver, auth and common UI changes to prevent merge races.
2. Select work by dependency readiness and shared-platform leverage. Do not simulate workflows whose persistence, policy or APIs do not exist.
3. Track specification, UI, API, persistence/migration, authorization, audit/outbox, integration, tests, live replica-set tests, browser E2E, operations and documentation independently.
4. Keep a module In progress until all module-specific acceptance criteria pass. A green CI run proves only the checks actually executed on that exact commit.
5. Reconcile open PRs against current main before merge; require exact-head typecheck, build, unit/integration tests, CodeQL, dependency review and repository governance. Never merge drafts or bypass failed checks.
6. Continue recovered-repository parity as a distinct workstream: compare semantic source and history, preserve unique recovered work, resolve case-sensitive collisions and record keep/port/merge/defer disposition before deletion or replacement.
7. Preserve MongoDB-native persistence, React/TypeScript/Vite/Tailwind, NestJS/Fastify, approved workspace design, MAC/MAD and synthetic-only non-production demo data.

This research supplement does not certify any standard, mark any module complete, or claim production readiness.


---

## Whole-ecosystem research and delivery audit — 2026-12-21

This is the current research supplement for the full ULMS ecosystem. The machine-readable 91-module catalogue in `apps/web/src/module-catalog-data.ts` remains the source of truth for module IDs, names, dependencies, workstreams, status labels and acceptance descriptions.

### Current implementation register (canonical catalogue)

**91 modules / 16 workstreams: 39 In progress, 52 Planned, 0 fully implemented and accepted, 0 verified.** "In progress" means work has begun or a foundation exists; it does not mean end-to-end operational. "Planned" means the canonical catalogue does not yet classify the module as in progress, even if a draft PR or isolated branch contains exploratory work. No programme-wide production readiness or standards certification is implied.

| Workstream | Total | In progress | Planned |
|---|---:|---:|---:|
| Platform and tenant foundations | 6 | 6 | 0 |
| Identity and access management | 8 | 7 | 1 |
| Academic administration | 8 | 7 | 1 |
| Learning operations | 8 | 3 | 5 |
| Grades and academic records | 5 | 1 | 4 |
| Student, staff and faculty | 5 | 1 | 4 |
| Finance and payments | 7 | 2 | 5 |
| Library services | 5 | 0 | 5 |
| Communication and notices | 5 | 1 | 4 |
| Master Admin Console (MAC) | 5 | 0 | 5 |
| Master Admin Dashboard (MAD) | 5 | 1 | 4 |
| Integration and orchestration | 5 | 3 | 2 |
| Developer ecosystem | 4 | 1 | 3 |
| Offline and device capabilities | 5 | 0 | 5 |
| Operations and reliability | 6 | 2 | 4 |
| Reporting, search and data insights | 4 | 1 | 3 |
| **Total** | **91** | **36** | **55** |

**Current in-progress module IDs:** PLT-001–PLT-006; IAM-001–IAM-006 and IAM-008; ACA-001–ACA-007; LRN-005, LRN-007, LRN-008; REC-004; PPL-001; FIN-005, FIN-007; COM-003; MAD-002; INT-001–INT-003; DEV-001; OPS-002, OPS-003; ANA-002.

**Planned catalogue modules:** ACA-008; LRN-001–LRN-004 and LRN-006; REC-001–REC-003 and REC-005; PPL-002–PPL-005; FIN-001–FIN-004 and FIN-006; LIB-001–LIB-005; COM-001, COM-002, COM-004, COM-005; MAC-001–MAC-005; MAD-001 and MAD-003–MAD-005; INT-004, INT-005; DEV-002–DEV-004; OFF-001, OFF-003–OFF-005; OPS-001, OPS-005 and OPS-006; ANA-001, ANA-003, ANA-004.

### Implementation evidence and gaps

The following is a domain-level interpretation of the current catalogue and repository records. The module-specific acceptance text and linked implementation/tests remain authoritative; this section is not a claim that every sub-capability below is complete.

- **Platform/tenant:** tenant-context, tenant lifecycle, versioned configuration, feature-policy, institutional hierarchy and regional-setting foundations are in progress. Complete trusted context propagation through API, workers and integrations; lifecycle provisioning saga; transactional configuration promotion; MAC/Vercel sync; policy cache consistency; full hierarchy lifecycle; cross-domain localization and replica-set acceptance remain gaps.
- **Identity/security:** OIDC/PKCE session foundation, signed MFA step-up policy, RBAC/ABAC, privileged-access policy, user lifecycle and metadata-only secret-reference governance are in progress. Complete refresh rotation/expiry/recovery, MFA enrollment/challenge/recovery, all-route authorization inventory, durable privileged grant lifecycle/quorum/break-glass/session binding, provisioning and IdP lifecycle, audit evidence and vault/workload identity/automated secret rotation.
- **Academic administration:** academic calendar, faculty/school/department, curriculum, course catalog, class/cohort/section, admissions/enrollment and progression work are in progress. Complete full student lifecycle, timetable/room allocation, rules and approvals, capacity/conflict management, event/audit integration and end-to-end browser/replica-set journeys.
- **Learning:** assessment/examination, attendance and collaboration have active foundations. Course workspace, versioned content, activities/resources, assignment submission and gradebook need end-to-end delivery and alignment with records/grade workflows.
- **Records:** academic record management is in progress; grade entry, independent review/approval, publication and transcript modules remain planned in the catalogue. Preserve immutable grade attribution, independent approval, controlled publication, transcript snapshots, correction/appeal and verifiable credential export.
- **People:** student profile is in progress. Staff/faculty profiles, effective-dated responsibilities, assignments/availability and document/credential lifecycle remain planned. Complete consent, retention, access segmentation, identity linking and academic/HR lifecycle.
- **Finance:** scholarship/waiver and reconciliation/reporting have active foundations. Fee schedules, balanced student ledger, payment orchestration, receipts, refunds and adjustment workflows remain planned. Require idempotent provider callbacks, immutable journal/reconciliation evidence, approval controls, settlement and tested reversals.
- **Library:** the five library modules are planned in the canonical catalogue. Draft branches and PRs exist for catalogue/holdings, digital resources, circulation/loans, reservations/holds and fine assessment; treat these as draft work until merged and accepted. Integrate MARC/metadata, circulation rules, rights, patron privacy, fines and finance safely.
- **Communications:** notification orchestration is in progress; announcement publishing, audience segmentation, templates and preferences remain planned in the catalogue. Draft implementation work exists for announcement lifecycle/workspace and localized templates; connect consent/preferences, delivery retries, suppression, audit and channel-provider adapters.
- **MAC/MAD:** MAC's five catalogue modules are planned; MAD tenant activity/onboarding visibility is in progress while health, performance, capacity and finance/alerts remain planned. Treat MAC and MAD as first-class ecosystem control plane and operational observability surfaces, not static admin pages. Require step-up, scoped grants, immutable audit, synthetic-only demo data, real service telemetry and operational actions with rollback.
- **Integration/developer:** provider adapters, webhook verification and transactional outbox foundations are in progress. Payment and hosting orchestration remain planned. Developer gateway/contracts are in progress; API credentials/scopes/quotas, SDKs and extension registry remain planned. Complete signed webhook intake, replay protection, durable delivery, provider health/rotation, quotas, contract tests and partner onboarding.
- **Offline/devices:** all five catalogue modules remain planned even though exploratory branches exist for tenant-partitioned IndexedDB, durable sync and conflict policies. Complete installable PWA, secure local partitioning, revocable device identity, offline authorization expiry, idempotent sync, deterministic conflict review and browser/device tests.
- **Operations:** telemetry and health/alert policy foundations are in progress. Durable job orchestration, backup/restore, deployment/environment management and disaster recovery remain planned. Complete worker leases/retries/dead-letter handling, end-to-end traces/metrics/logs, alert persistence/escalation, tested backups/restores and DR objectives.
- **Analytics/search:** analytics foundations are in progress; institutional reporting, secure export/scheduled delivery and cross-domain search remain planned. Implement row/record-level authorization, privacy-safe aggregates, lineage, retention, export expiry and audit.

### Global research: standards, open-source references and architecture decisions

#### 1. Higher-education data exchange and learning interoperability

- **1EdTech Edu-API** is the preferred higher-education enterprise data exchange target for organization, course, enrollment and outcomes data between SIS, LMS and campus applications. Implement as a versioned adapter with explicit data ownership, mapping and conformance fixtures: https://www.1edtech.org/standards/edu-api and https://standards.1edtech.org/
- **LTI 1.3 / LTI Advantage** is the secure external learning-tool launch and service integration pattern. Implement OIDC login initiation, issuer/audience checks, signed JWT validation, key rotation, deployment registration, scoped services, AGS grade posting and NRPS membership only where required: https://www.1edtech.org/standards/lti
- **QTI 3** supports exchange of assessment items, tests and results; preserve accessibility semantics and item/test versioning: https://www.imsglobal.org/spec/qti/v3p0/impl/
- **Caliper Analytics** provides standardized learning activity event exchange; use a privacy-aware event profile and avoid sending unnecessary learner-identifying attributes: https://standards.1edtech.org/
- **CASE** provides competency and academic-standard framework exchange; use it to map outcomes, curriculum and assessment alignment: https://standards.1edtech.org/
- **Common Cartridge** supports course content packaging and portability. **Open Badges 3.0** and **Comprehensive Learner Record (CLR)** support portable achievements and learner records: https://standards.1edtech.org/ and https://www.imsglobal.org/spec/ob/v3p0
- **OneRoster** is primarily a K–12 roster/gradebook exchange standard. Keep it as an optional partner adapter, not the core higher-education institutional data model. 1EdTech distinguishes it from Edu-API: https://standards.1edtech.org/
- 1EdTech standards are freely available, but claiming formal conformance requires following the applicable certification process; do not describe ULMS as certified without certification evidence: https://www.1edtech.org/specifications

#### 2. Digital identity and verifiable credentials

- Use **W3C Verifiable Credentials Data Model 2.0** as the stable recommendation baseline for credential architecture; treat later working drafts as experimental until finalized: https://www.w3.org/TR/vc-data-model-2.0/
- Credential issuance and verification require trusted issuer registries, proof verification, credential status/revocation, holder consent, selective disclosure, expiry and auditable key rotation.
- Open Badges 3.0 and CLR should be adapter profiles over the ULMS credential domain, not separate incompatible credential stores.

#### 3. Open-source higher-education and learning platforms

- **Moodle** is a mature open-source learning platform and workflow reference for course activities, assessment, gradebook and plugins. Its repository declares GPL-3.0; review copyleft obligations and exact dependency licences before copying or linking code: https://github.com/moodle/moodle
- **Open edX** provides course authoring and learner-facing LMS capabilities, extensibility through plugins/XBlocks/APIs and modular frontend lessons. Use its architecture as a reference without replacing ULMS's React/Vite and NestJS/Fastify stack: https://openedx.org/ and https://docs.openedx.org/en/latest/developers/references/developer_guide/architecture.html
- **Sakai** is an open-source higher-education platform with course, assessment, collaboration and LTI integration patterns. Its repository identifies Educational Community License 2.0; review terms before reuse: https://www.sakailms.org/ and https://github.com/sakaiproject/sakai
- **Canvas LMS** can be evaluated as an API/workflow reference, but confirm the exact repository and licence for the component/version considered before reuse.
- Decision: ULMS remains its own modular ecosystem; compare behavior, workflows, accessibility and interoperability, not product screenshots alone. No wholesale LMS replacement or blind code copying.

#### 4. Library, research and institutional repository ecosystem

- **FOLIO** is a cloud-native modular Library Services Platform with selectable applications for print/electronic resource management. Use it as the reference for independently extensible library workflows: https://docs.folio.org/docs/about-folio/
- **Koha** is a mature integrated library system covering cataloguing, circulation, acquisitions, serials and patron management; use its MARC and library workflow practices as a reference: https://www.koha-community.org/ and https://wwws.loc.gov/marc/marcsysvend.html
- **DSpace** is an institutional repository reference with REST, OAI-PMH and SWORD interfaces, useful for durable scholarly asset and repository integrations: https://dspace.org/ and https://github.com/DSpace/DSpace
- ULMS library/research domains should keep metadata, holdings, licensing, circulation, digital objects, preservation, identifiers, access rights and finance linked through explicit domain contracts.

#### 5. Security, privacy, accessibility and governance

- **NIST Cybersecurity Framework 2.0**: map institutional governance, risk ownership, protection, detection, response and recovery to measurable control owners and evidence: https://www.nist.gov/publications/nist-cybersecurity-framework-csf-20
- **OWASP ASVS 5.0**: turn security requirements into traceable application/API verification, particularly authentication, authorization, session management, validation, file handling, cryptography and logging: https://asvs.owasp.org/
- **NIST SP 800-207 Zero Trust**: authorize each request using verified subject, device, resource and policy context; network location and client-supplied tenant identifiers are not trust anchors: https://csrc.nist.gov/pubs/sp/800/207/final
- **GDPR**: implement lawfulness/transparency, purpose limitation, data minimisation, accuracy, storage limitation, integrity/confidentiality and accountability as data-domain controls, including retention, export, correction, erasure and legal hold: https://commission.europa.eu/law/law-topic/data-protection/information-business-and-organisations/principles-gdpr_en
- **WCAG 2.2**: use as the frontend accessibility baseline for keyboard/focus, target size, reflow, authentication, accessible errors and mobile interaction; automated scans must be supplemented by manual keyboard and assistive-technology testing: https://www.w3.org/TR/WCAG22/
- **Software supply chain**: require pinned dependencies, provenance, controlled build identities, signed artifacts and vulnerability review; use SLSA as a maturity framework: https://slsa.dev/

#### 6. Observability, operations and reliability

- **OpenTelemetry** is a vendor-neutral framework/toolkit for generating, exporting and collecting traces, metrics and logs; it is not itself a storage or dashboard backend. Instrument browser/API, workers, outbox, integrations and MongoDB operations with trace context and privacy-safe attributes: https://opentelemetry.io/docs/what-is-opentelemetry/
- Establish service-level indicators/objectives for API availability/latency, queue age, event delivery, sync backlog, payment reconciliation, backup recovery and tenant provisioning.
- MAD should present sourced, timestamped operational metrics and alert lifecycle state; never substitute hardcoded demo values for operational telemetry.
- Backup/restore and disaster recovery require recurring restore drills and measured recovery time/point objectives, not only backup job success.

### Global architecture decisions for ULMS

1. Preserve React + TypeScript + Vite + Tailwind for the responsive web/PWA frontend and NestJS + Fastify + TypeScript for backend APIs/workers.
2. Preserve MongoDB-native persistence, replica-set transactions, tenant-scoped access, versioned migrations, controlled indexes and transactional outbox/inbox.
3. Treat tenant identity as trusted server-side context propagated into API, background workers, event handlers, integrations, exports and offline sync. Never trust a client-supplied tenant ID alone.
4. Use modular monolith/domain boundaries and provider adapters where they reduce operational coupling; do not introduce microservices merely to imitate reference platforms.
5. Keep MAC as the governed platform control plane and MAD as its operational visibility plane, sharing policy, identity, audit and telemetry foundations.
6. Keep the 91-module programme traceable to real route, API, schema, permission, test, audit/event and operational evidence.
7. Keep synthetic demo data isolated to non-production environments, controllable through MAC and never automatically seeded into production.
8. Preserve offline-first capabilities only where data classification, local encryption, device revocation, tenant partitioning and conflict semantics are explicit.

### Parallel execution plan

| Priority lane | Modules/work packages | Parallel work allowed | Blocking dependencies / acceptance |
|---|---|---|---|
| A — security and tenant foundation | PLT-001–006, IAM-001–008 | Policy tests, session lifecycle, audit and secret governance can progress concurrently | Trusted tenant context, signed identity, transactional audit/outbox, negative cross-tenant tests |
| B — academic lifecycle | ACA-001–008, PPL-001–005 | Profiles, academic calendar, curriculum, course catalog and hierarchy can progress concurrently | Identity, hierarchy, term rules, enrollment and progression acceptance |
| C — learning and records | LRN-001–008, REC-001–005 | Course content, activities, attendance, assessment, grade workflow and transcript foundations can progress in parallel with clear contracts | Course/section membership, RBAC/ABAC, grade provenance, independent review and publication |
| D — finance | FIN-001–007, INT-004 | Fee policy, ledger and reconciliation rules can be specified/tested in parallel | Balanced ledger, idempotent payment events, provider contract and approval policy |
| E — library/research | LIB-001–005 | Catalog, digital resources and circulation foundations can be developed concurrently against shared catalog/holding contracts | Patron identity, MARC metadata, loan rules, finance integration and rights |
| F — communications | COM-001–005 | Templates, audience segmentation and preferences can be prepared in parallel | Consent, tenant audience resolution, durable delivery and provider adapter |
| G — MAC/MAD | MAC-001–005, MAD-001–005 | Console panels and dashboard read models can progress alongside shared platform APIs | Step-up grants, policy/audit, real telemetry and guarded operations |
| H — integration/developer | INT-001–005, DEV-001–004 | Provider adapters, SDK contracts and extension lifecycle can progress independently after API contracts stabilize | Credential scopes, signature verification, retries, replay protection and compatibility tests |
| I — offline/device | OFF-001–005 | PWA shell, local persistence, sync and conflict UI can proceed in staged parallel branches | Identity/session lifecycle, durable outbox, device revocation and offline threat model |
| J — operations/analytics | OPS-001–006, ANA-001–004 | Worker, telemetry, backup, reporting and search work can proceed concurrently | Trusted context, privacy policy, lineage, SLOs and restore evidence |
| K — whole-project frontend | Every module workspace | Independent workspace implementation and tests can proceed in parallel | Approved card/tab design, real API integration, permission states, WCAG and E2E |

### Repository execution and change-control rules

- Maintain both repositories as one product but separate Git histories. Reconcile semantic source, migrations, tests, CI and documentation; a path-only comparison is not code parity.
- Keep original-only security/gradebook/replica-set acceptance work until its value and compatibility are reviewed. Resolve `DOCS/` versus `docs/`, Node/pnpm and lockfile differences deliberately.
- Current open-PR inventory contains numerous draft module branches. Draft PRs are evidence of work in progress, not accepted functionality. Do not duplicate their scope; consolidate branch chains, fix dependency ordering and promote only after exact-head checks.
- Shared files (module catalogue, migration registry, route resolver, auth and common UI) require serialized integration to avoid conflicts; independent domain branches can continue in parallel.
- Require exact-head lint, typecheck, build, unit/integration tests, security/dependency checks, MongoDB replica-set tests where applicable, browser E2E, documentation checks and acceptance review.
- Do not merge drafts, bypass failed checks, label incomplete work complete, or claim production readiness without live deployment and operational evidence.

**Status of this supplement:** research and programme register only. It does not itself implement the listed modules, certify any standard, or mark any capability production-ready.


## Historical checkpoint — 2026-12-21 after MAC-002 merge (superseded by the MAC-004 checkpoint below)

This checkpoint supersedes earlier catalogue counts and repository path totals above. Earlier snapshots are retained for audit history.

- Development main: `4270f10bfe169af647076842337642727bac43c1`.
- Recovered repository main: `8742782506cc53a8f9790db5608d60594a119759`.
- Canonical catalogue: **91 modules / 16 workstreams; 40 In progress, 51 Planned, 0 accepted, 0 verified complete**.
- MAC-002 moved into In progress after PR #841 merged. Its current foundation adds a governed platform configuration revision policy, explicit Vercel team/environment binding, strict key/value metadata validation and production publication approval requirements. It is not yet a complete environment/secrets control plane or live Vercel sync service.
- IAM-007 remains In progress after its versioned audit-event envelope policy merged. The envelope is not yet a complete shared writer, producer-wide adoption, keyed/external tamper evidence or full retention/legal-hold implementation.
- OFF-002 remains In progress; tenant-partitioned IndexedDB persistence does not establish complete offline synchronization, device lifecycle, conflict resolution or revocation.
- ACA-008 remains Planned. Its current delivery is draft PR #843, not merged or accepted.
- MAC-003 remains Planned. Its current API foundation is draft PR #844, not merged or accepted.
- Current repository tree comparison: **922 development blob paths**, **488 recovered blob paths**, **91 shared paths**, **831 development-only paths**, **397 recovered-only paths**, **44 identical shared blobs**, **47 different shared blobs**, and **1,319 distinct paths**. Both recursive trees returned without truncation. This is path/blob evidence only, not semantic or runtime parity.
- Current in-progress IDs: PLT-001–PLT-006; IAM-001–IAM-008; ACA-001–ACA-007; LRN-005, LRN-007, LRN-008; REC-004; PPL-001; FIN-005, FIN-007; COM-003; MAC-002; MAD-002; INT-001–INT-003; DEV-001; OFF-002; OPS-002–OPS-004; ANA-002.
- Current planned IDs: ACA-008; LRN-001–LRN-004, LRN-006; REC-001–REC-003, REC-005; PPL-002–PPL-005; FIN-001–FIN-004, FIN-006; LIB-001–LIB-005; COM-001, COM-002, COM-004, COM-005; MAC-001, MAC-003–MAC-005; MAD-001, MAD-003–MAD-005; INT-004, INT-005; DEV-002–DEV-004; OFF-001, OFF-003–OFF-005; OPS-001, OPS-005, OPS-006; ANA-001, ANA-003, ANA-004.

No module is complete based on a catalogue label, policy helper, specification, isolated API, frontend shell or green CI alone. Keep each module In progress until its module-specific UI, API, persistence, authorization, audit/outbox, integration, replica-set, browser, accessibility, operational and documentation acceptance gates pass.


## Delivery branch follow-up — 2026-12-21

This note updates PR references without rewriting the historical catalogue/tree snapshot above.

- Current development main after the merged audit refresh: `23194499fd0ac59b85029d17235b121f93e59913`. The current tree remains 922 development blob paths; recovered main remains at the recorded 488 paths; 91 shared paths, 44 identical shared blobs and 47 different shared blobs.
- ACA-008 PR #843 was closed as superseded. The refreshed delivery is draft PR #846, based on the latest main and includes the dedicated timetable workspace, API, strict migration 0052, conflict engine, frontend contracts/tests, and direct MAC-003 navigation to the Authorization Policy workspace. Its exact-head CI is still running; ACA-008 remains Planned.
- MAC-003 PR #844 remains draft. Its API, strict migration 0053 file, repository-boundary exception, and service/migration tests now pass CodeQL, typecheck, workspace build, all tests, API image build, dependency review and governance checks at the current PR head. Migration 0053 remains intentionally unregistered until migration 0052 lands; replica-set HTTP acceptance, runtime policy-evaluator integration, platform event delivery and full frontend accessibility/E2E remain open. MAC-003 remains Planned.
- PR #845 merged the 40 In progress / 51 Planned programme refresh and two-repository path inventory checkpoint. No module status was promoted to complete.


## Current authoritative checkpoint — 2026-12-21 after MAC-004 foundation merge

This is the newest mainline checkpoint and supersedes the earlier 40/51 count above. The earlier section remains as a historical record of the state before MAC-004 was started.

- **Development main:** `562790ed204d89c3876ae88c7211a2f5f514ad84` (PR #849 merged).
- **Recovered repository main:** `8742782506cc53a8f9790db5608d60594a119759` (PR #307 is still a separate draft branch, not mainline).
- **Development canonical programme:** 91 unique modules / 16 workstreams; **41 In progress, 50 Planned, 0 whole modules fully implemented and verified**.
- The canonical module catalogue, `docs/modules/catalog.md`, `apps/web/src/module-catalog-data.ts`, frontend traceability matrix and catalogue integrity tests agree on the 41/50 split.
- **New In-progress module: MAC-004 — Integration and infrastructure administration.** PR #849 adds immutable metadata-only provider registration policy, adapter ID/version and category validation, HTTPS endpoint restrictions, secret-reference-only configuration, explicit platform/tenant scope, bounded capabilities and independently approved lifecycle transitions. It includes focused tests and module acceptance documentation.
- **MAC-004 remaining acceptance:** authenticated MAC workspace/API, dedicated permission provisioning, durable MongoDB provider registry/revisions, strict schema migration, runtime adapter registry and concrete connectors, credential rotation, egress/DNS protections, infrastructure/hosting orchestration, transactional audit/outbox, circuit breakers/quotas, MAD health projections, real replica-set/cross-tenant HTTP tests and browser/accessibility acceptance. The development PR is a policy foundation, not a production provider control plane.
- **IAM-001** is In progress and remains a partial OIDC/session lifecycle foundation. Refresh-token rotation, idle/absolute expiry, account-wide invalidation, recovery and production IdP provisioning remain open.
- Current In-progress IDs: PLT-001–PLT-006; IAM-001–IAM-008; ACA-001–ACA-007; LRN-005, LRN-007, LRN-008; REC-004; PPL-001; FIN-005, FIN-007; COM-003; MAC-002, MAC-004; MAD-002; INT-001–INT-003; DEV-001; OFF-002; OPS-002–OPS-004; ANA-002.
- Current Planned IDs: ACA-008; LRN-001–LRN-004, LRN-006; REC-001–REC-003, REC-005; PPL-002–PPL-005; FIN-001–FIN-004, FIN-006; LIB-001–LIB-005; COM-001, COM-002, COM-004, COM-005; MAC-001, MAC-003, MAC-005; MAD-001, MAD-003–MAD-005; INT-004, INT-005; DEV-002–DEV-004; OFF-001, OFF-003–OFF-005; OPS-001, OPS-005, OPS-006; ANA-001, ANA-003, ANA-004.
- The recovered repository has its own MAC-004 port in draft PR #307. That branch adds dedicated integration/infrastructure permissions, operation-to-target validation, high-impact approval requirements and an additive strict MongoDB schema migration. Its catalogue and frontend mirror are updated to 13 In progress / 78 Planned on the branch only; do not report those counts as recovered-main status until PR #307 passes CI and merges.
- Both repositories retain independent code histories. Do not equate parallel module status or documentation synchronization with code parity.

**Acceptance rule unchanged:** a module is not complete because a policy helper, API route, UI shell, migration file, documentation entry or green CI exists. End-to-end user journey, authorization, tenant isolation, durable persistence, audit/outbox, integration, recovery, accessibility, operational monitoring and documentation evidence must all pass.


---

## Latest evidence checkpoint — after MAC-004 PR #851 merge

**Checkpoint date:** 2026-12-21  
**Development main commit:** `a2af489d216d505604c6beb141e31cdd01509a81`  
**Catalogue:** 91 modules, 41 In progress, 50 Planned, 0 whole modules verified complete.  
**Work completed in PR #851:** MAC-004 policy foundation, canonical module row and frontend mirror; exact-head API typecheck/build/tests, three-member MongoDB replica-set test environment, repository governance, dependency review, CodeQL and container workflow all passed. PR #851 was merged. The module remains partial, not operationally complete.

**Important catalogue integrity issue:** the canonical row count is 41/50, but the prose "In-progress modules" list still says 40 and omits the new MAC-004 ID. This is a known documentation defect to be corrected in the next catalogue update. The 91 row records remain the source of truth.

### Global ecosystem research — primary-source refresh

The following research is mapped to concrete ULMS architecture and implementation decisions. This is a prioritized source register, not a claim that every external standard is already implemented or certified.

#### 1. Higher-education and learning-platform benchmarks

- **Moodle:** its architecture uses a core plus typed plugin system, with consistent permission, configuration and upgrade handling. ULMS should preserve its own modular domain architecture while requiring every extension to have a stable contract, permission model, lifecycle, migration strategy and compatibility policy.
  - https://docs.moodle.org/dev/Moodle_architecture
- **Open edX:** documents stable APIs between core and independently deployed applications, and React micro-frontends for learner-facing functions. This validates ULMS's specialist workspace direction, but does not justify changing the approved React/Vite + NestJS/Fastify + MongoDB-native stack.
  - https://docs.openedx.org/en/latest/developers/references/developer_guide/architecture.html
  - https://docs.openedx.org/en/latest/developers/concepts/platform_overview.html
- **Canvas and D2L Brightspace:** remain relevant institutional workflow and integration benchmarks. Benchmark course/assignment/gradebook, role-based workspaces, LTI launch, APIs, accessibility and administrator controls rather than copying their UI or architecture.

#### 2. Interoperability and portability

- **1EdTech Edu-API v1.0** is listed as Final and targets standardized exchange between higher-education administrative systems and teaching/learning systems. Prioritize a versioned adapter for institution/person/course/enrollment/outcome exchange, with ULMS canonical identifiers and strict tenant authority.
  - https://standards.1edtech.org/edu-api/
  - https://www.1edtech.org/standards/edu-api
- **LTI 1.3 Core** is listed as Final. Use its secure tool-launch and service-integration model for external learning tools. Add LTI Advantage services (Deep Linking, Assignment and Grade Services, Names and Role Provisioning) only where workflows require them.
  - https://standards.1edtech.org/lti/
- **QTI 3.0** supports portable assessment items/tests and results workflows. Build controlled import/export, validation, accessibility and version mapping for assessment modules.
  - https://www.1edtech.org/standards/qti
  - https://www.imsglobal.org/spec/qti/v3p0/impl/
- **Caliper Analytics 1.0** supplies a common event vocabulary for learning activity measurement. Map ULMS learning events through an event adapter; do not make analytics depend on vendor-specific payloads.
  - https://www.imsglobal.org/caliper/caliperv1p0/ims-caliper-analytics-implementation-guide
- **Common Cartridge, Open Badges and Comprehensive Learner Record** should inform course portability and verifiable learner achievements. Certification/conformance must be tested separately; merely supporting a data format does not establish certification.

#### 3. Multi-tenant security and identity

OWASP identifies cross-tenant leakage, tenant impersonation, tenant-context injection, cache/storage/queue isolation and noisy-neighbour resource exhaustion as key multi-tenant risks. ULMS must derive tenant authority from verified identities and server-side membership, and enforce it consistently across HTTP, WebSockets, background jobs, event consumers, caches, object storage, integration providers and offline sync. Client-supplied tenant identifiers are selectors, never authorization proof.
- https://cheatsheetseries.owasp.org/cheatsheets/Multi_Tenant_Security_Cheat_Sheet.html

Security acceptance should include negative cross-tenant tests for every data path, tenant-aware rate/concurrency limits, explicit cross-tenant service identities, scoped object storage, and audit evidence for privileged cross-tenant operations.

#### 4. MongoDB-native architecture and operational reliability

MongoDB Atlas documents two common approaches: separate databases for smaller numbers of tenants with varied/strict isolation requirements, or shared collections for large and structurally uniform tenant populations. In the shared-collection model, tenant segmentation is logical and must be enforced by the application tier. ULMS should preserve its explicit tenant-scoped repository conventions and validate them with real replica-set integration tests rather than treating a tenant field as a security boundary.
- https://www.mongodb.com/docs/atlas/build-multi-tenant-arch/

MongoDB multi-document transactions are available on replica sets and sharded clusters. Use them where a workflow needs atomicity across documents (for example state transition + audit + outbox); avoid transactions as a substitute for sound document design.
- https://www.mongodb.com/docs/manual/core/transactions/
- https://www.mongodb.com/docs/manual/core/transactions-production-consideration/

#### 5. Accessibility, offline and device continuity

- **WCAG 2.2** is a W3C Recommendation. Make it the default acceptance target across every ULMS workspace, dashboard, modal, data table, form, chart and PWA state. Include keyboard operation, visible focus, contrast, accessible names, error announcements and non-pointer operation.
  - https://www.w3.org/TR/wcag/
- **Background Sync** can defer service-worker work until connectivity returns, but MDN marks the API as limited availability. ULMS offline synchronization must therefore retain a foreground retry/reconciliation path and must not depend on Background Sync being present.
  - https://developer.mozilla.org/en-US/docs/Web/API/Background_Synchronization_API

#### 6. Privacy and AI governance

For EU deployments and processing of EU residents' data, the GDPR principles include lawfulness, fairness and transparency, purpose limitation, data minimisation and storage limitation. Convert these into institutional data classification, lawful-purpose records, retention schedules, data-subject workflows, processor inventories and audit evidence.
- https://commission.europa.eu/law/law-topic/data-protection/information-business-and-organisations/principles-gdpr_en

AI Act classification depends on intended purpose and context. Certain education use cases—including determining access/admission, evaluating learning outcomes, assessing education level and monitoring prohibited behaviour during tests—are listed as high-risk categories. ULMS must classify each AI feature individually; advisory information chatbots and tools that do not determine or materially influence access/outcomes may be treated differently. Require human oversight, traceability, risk controls and legal review where applicable; do not claim blanket compliance.
- https://ai-act-service-desk.ec.europa.eu/en/education-and-vocational-training
- https://ai-act-service-desk.ec.europa.eu/en/ai-act/annex-3
- https://digital-strategy.ec.europa.eu/en/policies/regulatory-framework-ai

#### 7. Operational metrics and service reliability

The new MAD-003 policy foundation defines bounded SLI/SLO evaluation for availability, error rate and p95 latency. It deliberately reports stale or low-sample telemetry as unknown. Next implementation stages are source instrumentation, durable rollups, versioned SLO registry, MAD charts, alert routing, incident workflow, and replica-set/load/browser acceptance. Never represent a policy evaluator as measured production uptime.

### Global research-to-workstream map

| Research domain | ULMS implementation targets |
|---|---|
| LMS / course delivery | LRN-001–LRN-008, ACA-004–ACA-006 |
| Assessment portability | ACA-008, LRN assessment, REC results |
| Higher-ed enterprise exchange | INT-001, DEV APIs, ACA/REC/PPL |
| Identity and tenant security | IAM-001–IAM-008, PLT-001, MAC |
| Finance and payments | FIN-001–FIN-007, INT-004 |
| Libraries and resources | LIB-001–LIB-005 |
| Communications | COM-001–COM-005 |
| Developer/extension ecosystem | DEV-001–DEV-004 |
| PWA and device continuity | OFF-001–OFF-004 |
| Platform administration | MAC-001–MAC-005, MAD-001–MAD-005 |
| Reliability and disaster recovery | OPS-001–OPS-006, MAD-003–MAD-004 |
| Privacy and governed AI | IAM, REC, ACA, analytics and platform governance |

No source above proves a ULMS feature is implemented. Product comparisons guide requirements; repository code, tests, security evidence and accepted end-to-end workflows determine implementation status.


## Latest mainline checkpoint — after MAD-003 PR #852 merge

**Checkpoint:** 2026-12-21  
**Development main commit:** `5bfe25faaca9922be37383a897348445e7b72d90`  
**Canonical catalogue:** 91 atomic modules across 16 workstreams; **42 In progress, 49 Planned, 0 whole modules verified complete**. The canonical documentation catalogue and frontend module catalogue both independently count 42/49.

- **PR #851 — MAC-004:** merged. Added governed provider registration metadata policy, tenant/platform scope, secret-reference-only configuration, capability and lifecycle validation, and independent approval before activation.
- **PR #852 — MAD-003:** merged. Added deterministic SLI/SLO evaluation for bounded request counts, availability, error rate and p95 latency; stale and low-sample telemetry returns unknown rather than healthy. Catalogue and frontend mirror are synchronized.
- PR #852 exact-head checks: ULMS CI, API container image, repository governance, dependency review and CodeQL all passed. Its first test run exposed an invalid stale-window fixture; the fixture was corrected, the exact-head suite reran successfully, and only then was the PR merged.
- Both modules remain partial. MAC-004 still lacks durable provider registry, runtime connectors, hosting orchestration, audit/outbox integration and MAD health. MAD-003 still lacks telemetry ingestion, durable rollups, versioned SLO registry, charts, alert routing and production measurement.
- The previous prose list of in-progress IDs is now reconciled to 42 and includes MAC-004 and MAD-003. The old 40/51 and 41/50 figures remain dated historical checkpoints, not current mainline totals.

This is a catalogue progress count, not a completion percentage: **zero of the 91 whole modules has yet been marked fully implemented and accepted**.
