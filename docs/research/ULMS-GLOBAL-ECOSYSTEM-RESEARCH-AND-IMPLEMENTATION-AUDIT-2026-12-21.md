# ULMS global ecosystem research and implementation audit

**Snapshot date:** 2026-12-21  
**Repository inspected:** `developulms/ulms` default branch `main`; companion repository `helloinnovators4/ulms` default branch `main`.  
**Purpose:** Whole-ecosystem research baseline, implementation evidence, gap register and parallel execution priorities.  
**Evidence rule:** Open draft PRs, planned workspaces, policy-only foundations and documentation are not counted as merged or accepted product modules.

## Executive status

The canonical atomic catalogue contains **91 modules across 16 product workstreams**: 55 marked In progress, 36 marked Planned, and **0 fully implemented and verified** under the catalogue's acceptance rules. This is the catalogue status, not a claim that no code exists. The repositories contain substantial frontend, API, identity, MongoDB, academic, MAC/MAD, offline and operational foundations. Many modules have useful partial implementations, but end-to-end lifecycle integration and live acceptance remain outstanding.

The repository README describes a 16-workstream programme and a substantial frontend/API baseline. The canonical catalogue itself states that screens, scaffolds, packages and workstreams are not product modules and that acceptance requires implementation, tests, tenant/security checks and documentation evidence.

## Repository access and reconciliation

| Repository | Default branch | Live access observed for connected account | Role in programme |
|---|---|---|---|
| `developulms/ulms` | `main` | Admin / maintain / push | Current practical implementation target |
| `helloinnovators4/ulms` | `main` | Write access verified in this session (branch creation, commits and PR creation succeeded) | Recovered source and historical evidence; preserve and compare |

The connected GitHub account successfully created a reconciliation branch, committed five catalogue/frontend synchronization files and opened PR #313 in the recovered repository during the 2026-12-21 audit. PR #313 was subsequently marked ready after its exact-head ULMS CI, CodeQL, repository governance and dependency-vulnerability workflows all passed, then squash-merged as `4a3df51fa595f9c9e33eb044252d1b9357533cd0`. The five-file change aligns the recovered catalogue, frontend module data, traceability matrix and integrity tests to 91 modules / 55 In progress / 36 Planned / 0 verified complete. The repository access correction PR #901 was also merged to development main as `ebea560e0554be1c43fd09f5ad8e4930fa5bca68` after all four exact-head workflows passed. Write access is verified for this session; continue to verify permissions at operation time and preserve original-only security, audit, MongoDB replica-set, CI and documentation evidence.

The development repository has 50+ visible open draft PRs in the inspected first API page, including parallel work in library, people, finance, offline synchronization, learning, MAC/MAD, communication, reporting and academic domains. Examples of current parallel streams include #720 communication templates, #860 offline conflict policy, #858 learning content, #857 MAD financial metrics, #844 MAC security policy, #699 digital library resources, #762 student profiles and #758 tenant lifecycle. PR #886 (LIB-001 authenticated catalogue workspace) has since merged; #875 (LIB-001 API), #880 (PPL-002 policy) and #883 (INT-004 policy) were already merged. PR #313 reconciled the recovered repository's catalogue/frontend mirrors and PR #901 corrected repository access evidence; both are now merged. Remaining open drafts are not accepted product modules. PR chains with non-main bases require dependency and merge-order review.

## Canonical 16-workstream programme

| Workstream | Modules | In progress | Planned | Principal scope and remaining closure |
|---|---:|---:|---:|---|
| Platform and tenant foundations | 6 | 6 | 0 | Tenant lifecycle/provisioning, configuration registry, feature flags, organization hierarchy, localization; complete provisioning saga, versioned config promotion, audited MAC/Vercel sync, full replica-set and cross-tenant acceptance. |
| Identity and access management | 8 | 8 | 0 | OIDC/session lifecycle, MFA, RBAC, ABAC, privileged access, user provisioning, audit, secrets; complete IdP enrollment/recovery, refresh/expiry/revocation, policy lifecycle, privileged grant lifecycle, vault rotation and route-wide acceptance. |
| Academic administration | 8 | 8 | 0 | Calendar/terms, hierarchy, curriculum, catalogue, offerings, admissions/enrollment, progression, timetable; finish downstream term dependencies, admission-to-student handoff, capacity/waitlists, authoritative scheduling registries and browser/replica-set lifecycle tests. |
| Learning operations | 8 | 5 | 3 | Course learning, content, activities, assignments/submissions, attendance, gradebook, discussions; connect learner/instructor workspaces to durable APIs, persistence, lifecycle, moderation and offline-safe acceptance. |
| Grades and academic records | 5 | 1 | 4 | Grade entry/review/publication, released results and transcripts; complete moderation, authorized release, transcript history, immutable provenance and registrar workflows. |
| Student, staff and faculty | 5 | 2 | 3 | Student/staff profiles, responsibilities, assignments/availability, documents/credentials; complete identity linkage, lifecycle APIs, effective dating, document security and dedicated workspaces. |
| Finance and payments | 7 | 2 | 5 | Fee schedules, ledgers, payment processing, receipts, scholarships/waivers, refunds and reconciliation; implement authoritative ledger persistence, balanced postings, provider orchestration, approval, refunds and reconciliation integration. |
| Library services | 5 | 1 | 4 | LIB-001 catalogue API/service/migration and initial workspace slice merged; holdings/copies, digital entitlements, circulation, reservations, fines and end-to-end acceptance remain open. |
| Communication and notices | 5 | 3 | 2 | Announcements, audience segmentation, notifications, templates and preferences; complete delivery providers, audience authorization, retry/idempotency and user delivery state. |
| Master Admin Console (MAC) | 5 | 3 | 2 | Tenant administration, platform configuration, security policies, integration/infrastructure administration, demo-data governance; complete privileged approval and audited lifecycle, real provider sync and tenant onboarding. |
| Master Admin Dashboard (MAD) | 5 | 4 | 1 | Platform health, tenant activity, service performance, resource capacity, financial metrics/alerts; connect authoritative telemetry and governed metrics to dashboards, alerts and operational workflows. |
| Integration and orchestration | 5 | 4 | 1 | Provider adapters, webhook verification, transactional outbox, payment orchestration, hosting orchestration; deliver runtime connectors, durable idempotency/replay, credential lifecycle and provider acceptance. |
| Developer ecosystem | 4 | 1 | 3 | API gateway/contracts, API credentials/quotas, SDKs, extension registry; implement gateway enforcement, typed SDKs, revocation/rate limits and extension sandbox/governance. |
| Offline and device capabilities | 5 | 3 | 2 | PWA, IndexedDB, durable synchronization, conflict resolution, device SDK; finish durable replay, per-domain conflict policies, cross-tab recovery, device trust and offline E2E matrix. |
| Operations and reliability | 6 | 3 | 3 | Workers, telemetry, health/alerts, backup/restore, deployment configuration, incident/DR; complete durable scheduling, metrics/traces, restore drills, measured RPO/RTO and Vercel deployment verification. |
| Reporting, search and data insights | 4 | 1 | 3 | Institutional reporting, analytics, secure exports, cross-domain search; build query execution/lineage, privacy suppression, scheduled delivery and permission-aware search. |
| **Total** | **91** | **55** | **36** | **0 fully implemented and verified** |

## What is actually implemented (repository evidence; partial unless stated)

### Frontend and PWA
- React + TypeScript + Vite + Tailwind application foundation, role/domain navigation, multi-tab/shareable workspace routing, responsive workspaces, module catalogue explorer, accessibility primitives and frontend tests.
- Direct workspace components exist for academic calendars/policies, organization hierarchy, institutional resources, course offerings, curriculum, enrolment, learning, admissions, gradebook, student results, faculty, roles, activity, notifications, agents, MAC, MAD, hosting, devices and preferences.
- The frontend parity audit records 55 view identifiers in the development repository versus 39 workspace destinations asserted by original-repository tests. Route presence is not proof of working domain workflows; explicit planned-workspace fallbacks remain.
- PWA manifest/service-worker shell, precached static assets, install/update/offline-ready affordances and offline API-navigation exclusions exist. Protected data caching and durable synchronization are separate module gates.

### Backend, identity and security
- NestJS/Fastify API foundation, OpenAPI and tenant-aware request context.
- OIDC PKCE/session foundations, tenant membership discovery, token revocation/logout, RBAC/ABAC evaluators and privileged-access/audit foundations.
- These are not equivalent to a fully deployed production IdP, full route coverage, MFA enrollment/recovery or completed privileged lifecycle.

### MongoDB-native data platform
- MongoDB connection lifecycle, tenant-scoped repository/collection boundaries, migration runner (the README reports 51 numbered migrations in the audited tree), replica-set transaction wrapper and transactional outbox/dispatcher.
- Real replica-set tests are present for selected transactional and academic flows. Production topology, backup/restore, failover, disaster recovery and full module-specific cross-tenant HTTP acceptance remain open.

### Academic, learning and records
- Academic calendar/term lifecycle, institutional hierarchy, curriculum, catalogue, offerings, admissions/enrollment, timetable, gradebook, moderation/result snapshots and release foundations.
- Learning assignments/submissions, attendance and discussion policy/workspace foundations.
- ACA-007 progression evaluator has advisory GPA/credit/term safeguards and human-review protections.
- These are partial slices, not complete integrated university journeys.

### Finance, communication, people and library
- FIN-007 read-only reconciliation matching foundation with split-settlement handling and currency totals; FIN-005 scholarship/waiver proposal metadata and approval evidence.
- Communication inbox/preferences and announcement foundations; PPL-002 staff/faculty profile policy foundation merged in #880, with its authenticated tenant API, persistence and dedicated workspace still outstanding.
- LIB-001 tenant-scoped catalogue API/service/migration and initial workspace slice merged in #875; hardened tenant-safe catalogue workspace merged in #886. Holdings, circulation, licensing, reservations, permissions provisioning and full end-to-end acceptance remain open.

### MAC and MAD
- MAC platform-admin grants, privileged controls, platform audit and demo-data inventory/approval foundations.
- MAD tenant activity/onboarding visibility and read-only health overview foundations.
- Full tenant provisioning, environment control plane, Vercel synchronization, policy/integration governance, authoritative metrics, resource/financial dashboards and operational alerting remain open.

### Integrations, developer ecosystem and operations
- Transactional outbox/event foundations, worker/agent/tool/approval components and DEV-001 versioned API contract metadata.
- ANA-002 governed metric-definition policy and secure scheduled-export policy foundations.
- Runtime gateway enforcement, API credentials/quotas, published SDKs, provider adapters, verified webhook intake, payment/hosting orchestration, telemetry collection and complete backup/restore execution remain open.

## Global research: reference ecosystem and standards to operationalize

The research baseline should guide interoperability and avoid reinventing mature standards. Reuse should be selective: ULMS retains its approved React/NestJS/MongoDB-native architecture and product design rather than copying another LMS wholesale.

1. **1EdTech standards** — Treat Edu-API as the higher-education enterprise data exchange reference for organizations, courses, enrollments and outcomes; LTI 1.3 / LTI Advantage for secure external learning-tool launches and services; QTI for assessment exchange; Caliper for learning analytics; Open Badges and Comprehensive Learner Record for portable achievements; Common Cartridge for content portability. Standards are free to use, but conformance certification has separate requirements. Sources: https://standards.1edtech.org/ ; https://www.1edtech.org/standards/edu-api ; https://www.1edtech.org/standards/lti ; https://www.1edtech.org/specifications
2. **Identity and trust** — Use OAuth 2.0, OpenID Connect, JWT and modern key rotation patterns for integrations; enforce tenant-bound authorization and least privilege locally. 1EdTech's security framework explicitly builds on OAuth 2.0, JWT and OIDC. Source: https://www.1edtech.org/standards/security-framework
3. **Open LMS architectures** — Moodle is a mature extensible LMS reference; Open edX demonstrates independently deployable learning services and course authoring/delivery separation; Sakai is a useful API/service-oriented higher-education reference; Canvas is useful as an interoperability/API reference. Compare concepts and extension contracts, not visual or architectural copying. Sources: https://moodle.org/ ; https://openedx.org/ ; https://www.sakailms.org/ ; https://github.com/instructure/canvas-lms
4. **Education ERP/SIS** — Frappe Education/ERPNext is a useful reference for admissions, student/teacher profiles, course scheduling, attendance, fee management and student self-service. Reuse process ideas and integration patterns, not its framework or data model. Sources: https://docs.frappe.io/erpnext/education-module-in-erpnext ; https://github.com/frappe/education
5. **Library systems** — Evaluate Koha and Evergreen as specialist library interoperability and circulation references; retain a provider-adapter approach and map holdings, bibliographic metadata, patrons, loans, holds, fines and digital resources to ULMS tenant-safe contracts. Sources: https://koha-community.org/ ; https://evergreen-ils.org/
6. **Offline-first/PWA** — Follow service-worker separation, app-shell caching, explicit offline fallbacks, quota handling and background synchronization constraints. Keep protected academic data tenant/user partitioned, encrypted where appropriate, TTL-bounded, integrity-checked and excluded from unsafe cache strategies. Sources: https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Offline_and_background_operation ; https://learn.microsoft.com/en-gb/microsoft-edge/progressive-web-apps/how-to/best-practices
7. **Accessibility and quality** — Apply WCAG 2.2 AA as the target for keyboard operation, focus visibility, semantic controls, contrast, responsive reflow and accessible asynchronous feedback. Test real role-based journeys, not just component snapshots. Reference: https://www.w3.org/TR/WCAG22/
8. **Data protection and records governance** — Design purpose limitation, minimization, retention, lawful access, export/deletion workflows, auditability, data residency and processor governance into each domain. Review GDPR obligations for EU/EEA deployments with institutional counsel and the applicable supervisory authority. Reference: https://gdpr-info.eu/

## Material audit findings and corrections required

1. **Status reconciliation (updated after mainline merges):** PR #875 merged the LIB-001 catalogue API/service/migration; PR #886 merged the hardened catalogue workspace; PR #880 merged the PPL-002 profile policy foundation; PR #883 merged the INT-004 payment policy; PR #890 fixed provider-reference handling. PR #890 subsequently fixed provider-reference handling for non-success outcomes and passed all five exact-head CI/security/governance checks before merge. The canonical catalogue now records 91 modules, 16 workstreams, 55 In progress, 36 Planned and 0 verified complete. These six modules remain partial and not accepted; PR #878 was closed as a superseded duplicate; #886 subsequently merged the hardened workspace. Keep all other planned-module status changes evidence-gated.
2. **Permission mismatch:** Existing parity documentation says both repos are writable, but live connected-account permissions show the original repository as pull-only. Correct the parity register and restore authorized write access before claiming mirror commits.
3. **Frontend parity:** The two app shells and workspace catalogs differ. Build one canonical mapping of 91 module IDs to route/workspace IDs, roles, API contracts and acceptance tests; do not copy one shell wholesale.
4. **PR dependency chains:** Many PRs are drafts and some target other feature branches rather than main. Review dependency graphs, rebase/merge order, stale branches, duplicate attempts and CI before marking any work integrated.
5. **Acceptance evidence:** Static source presence and unit tests do not prove live production readiness. Add cross-tenant HTTP tests, replica-set concurrency/rollback tests, browser journeys, accessibility, load/observability and deployment smoke tests per module.
6. **Toolchain parity:** Repository parity documentation records different Node/pnpm baselines and scripts. Reconcile package manifests, workspace layout, lockfiles, scripts and CI deliberately; do not transplant manifests wholesale.
7. **Documentation path case:** Original repository uses `DOCS/`; development repository uses `docs/`. Preserve case-sensitive path history and maintain a file-level disposition map.
8. **Production boundaries:** No automatic demo data in production; no claim of verified backup/restore, failover, Vercel environment sync, live IdP or payment settlement until observed.

## Parallel execution strategy

Run parallel work only where dependencies and file ownership permit; serialize shared contracts, migration ordering, package manifests and app-shell changes.

**Track A — unblock and integrate current PRs:** inspect every open draft's diff, target branch, dependencies, checks and review threads; identify duplicate/stale PRs; rebase dependent branches; merge only non-draft PRs whose required CI and acceptance gates pass. Keep incomplete work in draft.

**Track B — continue active modules:** tenant provisioning/configuration; identity/session/MFA/privileged grants; timetable and learning/attendance; grade moderation/release/transcripts; finance ledger/payment/refund; people and communication; MAC/MAD; offline queue/conflict; analytics/telemetry.

**Track C — start remaining planned modules in parallel:** prioritize LRN-001 course learning workspace, REC-005 transcript management, PPL-003 responsibilities, FIN-001 fee schedules, MAC-001 tenant administration, MAD-001 health overview, DEV-003 SDK and OFF-003 durable synchronization. LIB-001, PPL-002 and INT-004 are now in progress; continue their remaining work without counting them as complete. Respect prerequisites; do not bypass unfinished dependency controls.

**Track D — whole-project frontend:** canonical 91-module route matrix; responsive role-based workspaces; functional CRUD/lifecycle actions; real API integration; loading/empty/error/unauthorized states; keyboard/WCAG 2.2; PWA/offline states; end-to-end journeys.

**Track E — ecosystem quality:** API/contract conformance, migration and index review, cross-tenant negative tests, replica-set concurrency/failover, audit/outbox atomicity, backup/restore drills, telemetry/alerts, security/dependency scans and deployment verification.

## Additional global research backlog

Continue focused standards and regulatory research before implementing these cross-cutting capabilities:

- **European higher-education mobility and data exchange:** Erasmus Without Paper (EWP) and the European Student Card ecosystem; map institutional identity, learning agreements, mobility records and exchange workflows to adapter contracts rather than hard-coding external schemas into core domain models.
- **Digital identity and trust services:** monitor the European Digital Identity Wallet and eIDAS 2.0 implementation; evaluate wallet-based identity attributes and verifiable credentials only behind explicit trust, consent, issuer and revocation policies.
- **AI governance:** assess the EU AI Act by ULMS use case and role; distinguish administrative automation from high-risk educational decisions, preserve human oversight, traceability, contestability and impact assessment, and do not infer compliance from a technical feature.
- **Privacy engineering:** operationalize GDPR data-subject workflows, lawful-purpose records, minimization, retention, access/export/deletion, processor controls and cross-border transfer review.
- **Financial and payment operations:** review applicable PSD2/PSD3/PSR, strong customer authentication, provider webhook verification, chargeback/refund handling, settlement evidence and ledger controls with qualified legal/compliance review before enabling regulated flows.
- **Operational assurance:** map ISO 27001/27017/27018 and SOC 2 control families as evidence frameworks where relevant; do not claim certification without an independent audit.
- **Accessibility and procurement:** retain WCAG 2.2 AA as the engineering target and review EN 301 549 and public-sector procurement requirements for each deployment jurisdiction.
- **Data portability and semantic interoperability:** maintain versioned mappings for Edu-API, OneRoster, LTI, QTI, Caliper, CASE, CLR, Open Badges, EWP and library exchange formats; test round-trip fidelity and explicit loss reporting.

## Per-module definition of done

A module is complete only when all applicable conditions are evidenced:
- Canonical module ID, owner, dependencies, workspace/route and role matrix are recorded.
- Real domain API and persistence implement the required lifecycle; no placeholder or mock-only success path.
- Trusted tenant context, server-side RBAC/ABAC, validation, audit and transactional outbox are enforced where applicable.
- Idempotency, concurrency, retries, pagination, failure recovery and data-retention controls are addressed.
- Unit/component, API integration, cross-tenant negative, MongoDB replica-set and browser E2E tests pass as applicable.
- WCAG 2.2 AA and responsive/mobile/PWA behavior are tested.
- Documentation, module catalogue, roadmap and both-repository parity evidence are updated.
- CI, review, merge and deployment smoke test evidence is linked; live acceptance is explicitly distinguished from CI.

## Next measurable deliverables

1. Correct the 91-module status register from actual merged source and PR evidence.
2. Publish the 91-module-to-frontend-route/API/role/acceptance traceability matrix.
3. Reconcile original/development repository file inventories and access rights.
4. Close or explicitly sequence the active PR dependency graph.
5. Deliver independent planned-module slices in parallel, beginning with learning, records, people, finance, library, MAC/MAD, developer SDK and offline synchronization.
6. Report only completed commits, passing checks and verified acceptance; do not represent a plan or draft PR as completed work.

## External references
- 1EdTech: https://standards.1edtech.org/
- Edu-API: https://www.1edtech.org/standards/edu-api
- LTI: https://www.1edtech.org/standards/lti
- 1EdTech Security Framework: https://www.1edtech.org/standards/security-framework
- Frappe Education: https://docs.frappe.io/erpnext/education-module-in-erpnext
- Open edX: https://openedx.org/
- Moodle: https://moodle.org/
- Sakai: https://www.sakailms.org/
- Koha: https://koha-community.org/
- Evergreen: https://evergreen-ils.org/
- MDN PWA offline guide: https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Offline_and_background_operation
- WCAG 2.2: https://www.w3.org/TR/WCAG22/
- GDPR: https://gdpr-info.eu/


## Parallel execution and integration checkpoint — 2026-12-21

The live development-main catalogue and the recovered repository catalogue now both contain the same 91 module IDs and the same 55 In progress / 36 Planned split. This is register parity, not full source-tree or runtime parity.

Exact-head workflow observations for current delivery branches:
- PR #686 execution umbrella: all five observed workflows (CodeQL, API container image, ULMS CI, repository governance and dependency review) passed at head `2e00738b8c84da7145de94f7f62abb14c3aa6bf4`. It remains draft, reports `mergeable: false`, and contains 283 commits / 87 changed files. Treat this as an integration/rebase/conflict-resolution queue, not a merge-ready release.
- PR #720 COM-004 localized templates: ULMS CI, CodeQL, governance and dependency review passed at head `c89f36b31590181c9ad466d8f296d0a5047c59d6`. It remains draft and targets the execution branch, not main; persistence, approval, delivery integration and browser/replica-set acceptance remain outstanding.
- PR #708 OFF-003 durable offline queue and PR #709 OFF-004 conflict policy: their four observed workflows passed at heads `76e9bcef7a83c3458f5a282b4bf9a833cb0e964f` and `dbb8303482c777867708b167513e738465adb6da` respectively. They are stacked on dependent OFF-002/OFF-003 branches; do not merge out of dependency order. Authenticated application integration, API replay contracts, browser concurrency, user conflict resolution and audit acceptance remain outstanding.
- PR #844 MAC-003 security policy API foundation: five observed workflows passed at head `ea19260c4e4e7dbf15e4de8b25c291c3d9652f43`. It remains draft and reports `mergeable: false`; migration 0053 registration after migration 0052, replica-set HTTP acceptance, runtime evaluator enforcement, platform outbox events and complete accessible workspace acceptance remain outstanding.

Green CI is necessary but does not by itself satisfy module acceptance. Keep these changes in their dependency order and preserve the 91-module scope. No module is promoted to complete by this checkpoint.


## Global ecosystem research refresh — 2026-12-21

This refresh records the current primary-source findings and their direct ULMS engineering consequences. Standards are integration targets; ULMS must not claim conformance or certification merely because an adapter or data model exists.

### 1. Higher-education and learning interoperability

- **1EdTech Edu-API:** use for higher-education organizations, courses, enrollments and outcomes exchange between SIS, LMS and campus applications.
- **LTI 1.3 / LTI Advantage:** secure remote-tool launch and service integration. Keep issuer, client, deployment, key rotation, audience, nonce/state, and scoped service authorization explicit.
- **QTI 3.x:** assessment item/test exchange; preserve accessibility semantics and response-processing fidelity.
- **Caliper Analytics:** versioned event vocabulary and analytics exchange. Use ULMS's durable event/outbox path rather than emitting non-durable browser events as institutional evidence.
- **CASE, Open Badges 3.0 and CLR:** competency frameworks and portable achievement records. Model issuer, subject, evidence, status/revocation, signature/verification and provenance.
- **Common Cartridge:** course content package exchange; validate package manifests, links, media, rights and accessibility before import.
- **OneRoster:** keep as an optional K–12 adapter, not the canonical higher-education data model.

Primary sources: 1EdTech standards portal, LTI, QTI and Open Badges specifications.

### 2. European higher-education identity and mobility

- **Erasmus Without Paper (EWP):** provides an exchange network for higher-education institutions to manage mobility information online. Implement a versioned EWP adapter and institutional agreement workflows; do not make EWP schemas the internal academic model.
- **European Student Card (ESC) / ESC Router:** enables participating institutions to integrate student-card features and validate student status. Treat ESCN/ESI as externally governed identifiers and minimize disclosure.
- **EUDI Wallet / eIDAS 2.0 and European Digital Credentials:** design a trust adapter for issuer, credential format, verification, status/revocation, consent and evidence. Wallet support must remain optional and must not silently replace institutional identity or local authorization.

Primary sources: European Commission Erasmus+ EWP and ESCI pages; European Commission digital identity policy; Europass digital credentials.

### 3. EU AI Act and education workflows

The Commission's current implementation timeline reflects the 2026 AI Omnibus changes: transparency rules apply from August 2026; high-risk requirements for systems in areas including education apply from 2 December 2027. Classification is based on intended purpose and the applicable legal provisions, not on the generic label "AI".

For ULMS, perform a documented use-case classification before enabling AI for admission/access decisions, educational assessment, learner evaluation or other consequential workflows. Where applicable, implement provider/deployer role allocation, risk management, data governance, technical documentation, logging, user information, human oversight, accuracy/robustness/security, contestability and appeal. Keep AI assistance separate from final academic decisions unless the institution's lawful governance explicitly authorizes otherwise.

Primary sources: Regulation (EU) 2024/1689, Annex III; European Commission AI Act implementation timeline.

### 4. Accessibility and European procurement

WCAG 2.2 AA remains the product engineering target for all ULMS workspaces, components, PWA journeys and generated documents. EN 301 549 v4.1.1 was published in 2026 and updates its technical content to WCAG 2.2. The Commission's harmonisation page still identifies v3.2.1 as the latest version harmonised for the Web Accessibility Directive at the time of this refresh; publication of a newer technical edition alone does not establish that it has been cited in the Official Journal. Track the harmonisation notice separately from engineering adoption.

Acceptance must cover keyboard operation, focus visibility/order, target size, accessible authentication, error identification, screen-reader semantics, reflow/zoom, contrast, captions, document accessibility and assistive-technology testing. Do not equate automated axe scans with full WCAG/EN conformance.

### 5. Multi-tenant security

OWASP's multi-tenant guidance reinforces the following platform invariants:
- derive tenant context from verified identity and authorized membership, never from untrusted request fields;
- enforce tenant scope in repository/service queries, object storage, caches, queues, search, exports and background workers;
- treat platform-wide and cross-tenant operations as explicit privileged identities with narrow scopes;
- apply tenant-aware quotas to shared queues and resource bottlenecks, not only HTTP request counts;
- bind credentials to explicit tenant/environment/scope, rotate and revoke them, and never log secrets;
- test cross-tenant denial, tenant offboarding, backup restoration and residual-data retention;
- preserve tenant attribution in security/audit events while keeping audit access separately authorized.

### 6. MongoDB reliability and transactional design

- Multi-document transactions are supported on replica sets and sharded clusters; they are not a substitute for thoughtful aggregate/document design.
- Set transaction-level read/write concerns intentionally. Do not set per-operation write concern inside a transaction.
- For durable production commits, evaluate majority write concern and appropriate read concern against the service's latency/durability requirements.
- Retryable writes require replica-set or sharded topology and supported driver semantics; writes inside a multi-document transaction are not individually retryable. Retry transaction commits according to driver guidance and make application operations idempotent.
- Test primary stepdown, transient transaction errors, duplicate delivery, rollback, idempotency, and outbox/inbox atomicity on a real replica set.

### 7. Research-to-implementation traceability

| Research area | ULMS domains affected | Engineering artefacts and acceptance |
|---|---|---|
| Edu-API / LTI / QTI / Caliper / CASE / CLR / Open Badges | ACA, LRN, REC, ANA, INT, DEV | Versioned adapters, mapping registry, conformance fixtures, round-trip and loss-report tests |
| EWP / ESC / EUDI / digital credentials | IAM, PPL, ACA, REC, INT | Trust registry, consent, issuer validation, status/revocation, institutional mobility workflows |
| AI Act | AI gateway, admissions, assessment, grades, progression, reporting | Use-case inventory, classification memo, human oversight, traceability, appeal and governance controls |
| WCAG 2.2 / EN 301 549 | All frontend workspaces, PWA, documents | Component and journey accessibility tests, manual assistive-tech checks, jurisdictional standards register |
| OWASP multi-tenancy | PLT, IAM, MAC, MAD, all tenant data domains | Tenant context enforcement, negative-path isolation tests, worker/cache/search/storage partition checks |
| MongoDB transactions/reliability | All persisted domains, outbox, migration and worker services | Replica-set integration, majority durability policy, idempotency, failover/rollback and recovery tests |

### Primary research references checked on 2026-12-21

- 1EdTech Standards Portal: https://standards.1edtech.org/
- 1EdTech LTI 1.3: https://www.1edtech.org/standards/lti
- QTI 3.0 implementation guide: https://www.imsglobal.org/spec/qti/v3p0/impl
- Open Badges 3.0: https://www.imsglobal.org/spec/ob/v3p0
- Erasmus Without Paper: https://erasmus-plus.ec.europa.eu/european-student-card-initiative/ewp
- European Student Card: https://erasmus-plus.ec.europa.eu/european-student-card-initiative/card/how-it-works
- EU AI Act, Regulation (EU) 2024/1689: https://eur-lex.europa.eu/eli/reg/2024/1689
- European Commission AI Act timeline: https://digital-strategy.ec.europa.eu/en/policies/regulatory-framework-ai
- WCAG 2.2: https://www.w3.org/TR/WCAG22/
- EN 301 549 v4.1.1: https://www.etsi.org/deliver/etsi_en/301500_301599/301549/04.01.01_60/
- European Commission Web Accessibility Directive standards: https://digital-strategy.ec.europa.eu/en/policies/web-accessibility-directive-standards-and-harmonisation
- OWASP Multi-Tenant Security Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Multi_Tenant_Security_Cheat_Sheet.html
- MongoDB Transactions: https://www.mongodb.com/docs/manual/core/transactions/
- MongoDB Retryable Writes: https://www.mongodb.com/docs/manual/core/retryable-writes/
- MongoDB Replica Set Rollbacks: https://www.mongodb.com/docs/manual/core/replica-set-rollbacks/
