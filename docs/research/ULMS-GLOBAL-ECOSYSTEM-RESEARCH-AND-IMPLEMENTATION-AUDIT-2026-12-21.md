# ULMS global ecosystem research and implementation audit

**Snapshot date:** 2026-12-21  
**Repository inspected:** `developulms/ulms` default branch `main`; companion repository `helloinnovators4/ulms` default branch `main`.  
**Purpose:** Whole-ecosystem research baseline, implementation evidence, gap register and parallel execution priorities.  
**Evidence rule:** Open draft PRs, planned workspaces, policy-only foundations and documentation are not counted as merged or accepted product modules.

## Executive status

The canonical atomic catalogue contains **91 modules across 16 product workstreams**: 52 marked In progress, 39 marked Planned, and **0 fully implemented and verified** under the catalogue's acceptance rules. This is the catalogue status, not a claim that no code exists. The repositories contain substantial frontend, API, identity, MongoDB, academic, MAC/MAD, offline and operational foundations. Many modules have useful partial implementations, but end-to-end lifecycle integration and live acceptance remain outstanding.

The repository README describes a 16-workstream programme and a substantial frontend/API baseline. The canonical catalogue itself states that screens, scaffolds, packages and workstreams are not product modules and that acceptance requires implementation, tests, tenant/security checks and documentation evidence.

## Repository access and reconciliation

| Repository | Default branch | Live access observed for connected account | Role in programme |
|---|---|---|---|
| `developulms/ulms` | `main` | Admin / maintain / push | Current practical implementation target |
| `helloinnovators4/ulms` | `main` | Read-only (pull) | Recovered source and historical evidence; preserve and compare |

The original repository's connected account currently reports pull-only access. Older parity documentation says both repositories were writable; that permission statement is stale and must be corrected. Do not claim cross-repository write synchronization until access is restored. Preserve original-only security, audit, MongoDB replica-set, CI and documentation evidence.

The development repository has active parallel PRs across library, people, learning, finance, offline synchronization and MAC/MAD. Recent merged slices: #875 LIB-001 tenant-scoped catalogue API/migration, #880 PPL-002 staff-profile policy foundation and #883 INT-004 payment orchestration policy. Active follow-on/parallel drafts include #886 LIB-001 tenant-safe workspace, #858 LRN-002 content, #860 OFF-004 conflict policy, #857 MAD-005 financial metrics and #844 MAC-003 security-policy API. Superseded drafts #876, #877 and #878 have been closed. Open PRs remain partial delivery, not module acceptance.

## Canonical 16-workstream programme

| Workstream | Modules | In progress | Planned | Principal scope and remaining closure |
|---|---:|---:|---:|---|
| Platform and tenant foundations | 6 | 6 | 0 | Tenant lifecycle/provisioning, configuration registry, feature flags, organization hierarchy, localization; complete provisioning saga, versioned config promotion, audited MAC/Vercel sync, full replica-set and cross-tenant acceptance. |
| Identity and access management | 8 | 8 | 0 | OIDC/session lifecycle, MFA, RBAC, ABAC, privileged access, user provisioning, audit, secrets; complete IdP enrollment/recovery, refresh/expiry/revocation, policy lifecycle, privileged grant lifecycle, vault rotation and route-wide acceptance. |
| Academic administration | 8 | 8 | 0 | Calendar/terms, hierarchy, curriculum, catalogue, offerings, admissions/enrollment, progression, timetable; finish downstream term dependencies, admission-to-student handoff, capacity/waitlists, authoritative scheduling registries and browser/replica-set lifecycle tests. |
| Learning operations | 8 | 4 | 4 | Course learning, content, activities, assignments/submissions, attendance, gradebook, discussions; connect learner/instructor workspaces to durable APIs, persistence, lifecycle, moderation and offline-safe acceptance. |
| Grades and academic records | 5 | 1 | 4 | Grade entry/review/publication, released results and transcripts; complete moderation, authorized release, transcript history, immutable provenance and registrar workflows. |
| Student, staff and faculty | 5 | 2 | 3 | Student/staff profiles, responsibilities, assignments/availability, documents/credentials; complete identity linkage, lifecycle APIs, effective dating, document security and dedicated workspaces. |
| Finance and payments | 7 | 2 | 5 | Fee schedules, ledgers, payment processing, receipts, scholarships/waivers, refunds and reconciliation; implement authoritative ledger persistence, balanced postings, provider orchestration, approval, refunds and reconciliation integration. |
| Library services | 5 | 1 | 4 | Catalogue/holdings, digital resources, circulation, reservations, fines; current open drafts indicate work has started, but catalogue status and end-to-end evidence need reconciliation. |
| Communication and notices | 5 | 3 | 2 | Announcements, audience segmentation, notifications, templates and preferences; complete delivery providers, audience authorization, retry/idempotency and user delivery state. |
| Master Admin Console (MAC) | 5 | 3 | 2 | Tenant administration, platform configuration, security policies, integration/infrastructure administration, demo-data governance; complete privileged approval and audited lifecycle, real provider sync and tenant onboarding. |
| Master Admin Dashboard (MAD) | 5 | 3 | 2 | Platform health, tenant activity, service performance, resource capacity, financial metrics/alerts; connect authoritative telemetry and governed metrics to dashboards, alerts and operational workflows. |
| Integration and orchestration | 5 | 4 | 1 | Provider adapters, webhook verification, transactional outbox, payment orchestration, hosting orchestration; deliver runtime connectors, durable idempotency/replay, credential lifecycle and provider acceptance. |
| Developer ecosystem | 4 | 1 | 3 | API gateway/contracts, API credentials/quotas, SDKs, extension registry; implement gateway enforcement, typed SDKs, revocation/rate limits and extension sandbox/governance. |
| Offline and device capabilities | 5 | 2 | 3 | PWA, IndexedDB, durable synchronization, conflict resolution, device SDK; finish durable replay, per-domain conflict policies, cross-tab recovery, device trust and offline E2E matrix. |
| Operations and reliability | 6 | 3 | 3 | Workers, telemetry, health/alerts, backup/restore, deployment configuration, incident/DR; complete durable scheduling, metrics/traces, restore drills, measured RPO/RTO and Vercel deployment verification. |
| Reporting, search and data insights | 4 | 1 | 3 | Institutional reporting, analytics, secure exports, cross-domain search; build query execution/lineage, privacy suppression, scheduled delivery and permission-aware search. |
| **Total** | **91** | **52** | **39** | **0 fully implemented and verified** |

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
- Communication inbox/preferences and announcement foundations; people profile work in progress.
- Library API and catalogue workspace drafts are open (#875, #878). They are not merged or accepted.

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

1. **Status mismatch:** The canonical catalogue marks all five Library modules Planned, while active draft PRs #875/#878 already contain library API/UI work. Several other Planned rows also have draft PRs or code branches (for example LRN-002, REC-001, PPL-002, FIN-006, OFF-004 and MAD-005). Reconcile status using merged code and acceptance evidence; an open draft alone does not justify In progress or Complete.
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

**Track C — start remaining planned modules in parallel:** prioritize LRN-001 course learning workspace, REC-005 transcript management, PPL-003 responsibilities, FIN-001 fee schedules, LIB-001 catalogue, MAC-001 tenant administration, MAD-001 health overview, INT-004 payment orchestration, DEV-003 SDK and OFF-003 durable synchronization. Respect prerequisites; do not bypass unfinished dependency controls.

**Track D — whole-project frontend:** canonical 91-module route matrix; responsive role-based workspaces; functional CRUD/lifecycle actions; real API integration; loading/empty/error/unauthorized states; keyboard/WCAG 2.2; PWA/offline states; end-to-end journeys.

**Track E — ecosystem quality:** API/contract conformance, migration and index review, cross-tenant negative tests, replica-set concurrency/failover, audit/outbox atomicity, backup/restore drills, telemetry/alerts, security/dependency scans and deployment verification.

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


## Evening checkpoint — 2026-12-21

The mainline catalogue was refreshed after three verified merges: PR #875 (LIB-001 tenant-scoped catalogue API and migration 0054), PR #880 (PPL-002 bounded staff/faculty profile proposal and independent-approval policy), and PR #883 (INT-004 immutable payment intent/state-transition policy). The canonical status is now **91 modules / 16 workstreams / 52 In progress / 39 Planned / 0 fully implemented and verified**. These policy and vertical slices remain partial; the 91-module live-acceptance register still requires evidence for each module.

The library frontend contract, tenant-switch/session-expiry data clearing and workspace acceptance tests are being re-applied on current main in PR #886. Its earlier stale-base attempts were closed after their changes were transferred; exact-head CI is pending. The remaining planned work continues in parallel through learning content (#858), offline conflict handling (#860), MAD financial metrics (#857) and MAC security policy (#844). PR #844 requires migration-sequence reconciliation because main already uses migrations 0053 and 0054.
