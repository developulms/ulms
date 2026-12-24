# ULMS global ecosystem research and dual-repository execution audit — 2026-12-24


> **Live-mainline correction — 24 December 2026:** The canonical `docs/modules/catalog.md` on current `main` now records **91 In Progress / 0 Planned / 0 fully implemented and verified** across 16 workstreams. This supersedes historical 12/79, 49/42 and 66/25 snapshots elsewhere in this document. The latest catalogue records PR #1085 (PLT-001), #1088 (COM-005) and #1090 (ANA-002) as merged partial increments after five exact-head workflows passed each; none completes its module. Current open MAC work includes #1064 (provider registry API) and #1075 (metadata-only topology selection with `executionAuthorized: false`). Open strict-input hardening increments include #1091–#1095. Recheck exact PR heads, dependencies, mergeability and post-merge workflows before merging. This correction does not change any module to accepted or production-ready.

**Purpose:** current research map, implementation evidence, parallel delivery priorities and reconciliation controls for the complete ULMS ecosystem.
**Primary delivery repository:** https://github.com/developulms/ulms
**Companion/recovered repository:** https://github.com/helloinnovators4/ulms
**Canonical scope:** 91 atomic modules across 16 workstreams.
**Audit limitation:** repository and documentation audit only. No live production deployment, legal compliance, standards certification or full-module acceptance is inferred.

## 1. Executive status

The primary repository's canonical `docs/modules/catalog.md` records 91 In progress, 0 Planned, 0 fully implemented and verified as of 2026-12-23. These are roadmap labels, not delivery completion. Every module remains subject to module-specific live acceptance.

Recent primary-repository evidence:
- PR #1067 (commit `117ea0b1f290f891c379e6cd919dd0c142bfc5da`) adds LRN-004 submission lifecycle tests and acceptance documentation; exact-head CI, CodeQL, Dependency Review, API container and governance passed. LRN-004 remains partial.
- PR #1069 (commit `1cc58dde23483b9e275d2becc4b55ae97d624228`) adds a first-party learning telemetry event contract and validation tests. Durable source authorization, persistence, processing, retention and MAD visualisation remain outstanding.
- PR #1070 is an open draft identifier-boundary hardening change at the latest inspected catalogue checkpoint; it must be rechecked before further edits.
- PR #1072 and companion PR #359 record the binding independent-native-technology ownership decision in both repositories.
- PR #1061 hardens PPL-002 idempotency replay; PR #1063 adds a provider-family/capability catalogue, not a working deployment engine.
- The latest inspected primary documentation commit is `ce76c6b1aee15863b7a9c9db48c999891facd420`.

The companion repository has its own architecture, source layout and extensive earlier acceptance history. Its 91-module register and implementation evidence must be mapped into the primary canonical module IDs. Neither repository is a safe blind mirror of the other.

## 2. Binding technology ownership decision

ULMS core capabilities must be first-party ULMS technology. The native academic, learning, assessment, analytics, credentials, identity, integration, device and institutional workflows must run with all external compatibility adapters disabled.

External standards and platforms are research inputs. Optional, replaceable import/export or protocol adapters may be added when an institution requires them, but they must not become core dependencies, sources of truth, tenant authorities or mandatory runtime services.

ULMS owns its domain models, service contracts, event pipeline, assessment runtime, credential issuer/verifier, identity and authorization services, extension framework, device SDK and operations control plane.

## 3. Global research mapped to the 16 workstreams

| Workstream | Global research themes | First-party ULMS engineering outcome |
|---|---|---|
| 01 Platform and tenant foundations | SaaS tenancy, domain boundaries, policy/configuration, resilient provisioning | Immutable tenant context, tenant registry, configuration and feature policy, isolation tests |
| 02 Identity and access | OIDC/OAuth security, MFA, NIST zero trust, GDPR | ULMS identity/session lifecycle, RBAC/ABAC, step-up, lifecycle, audit |
| 03 MAC | Control planes, privileged operations, secrets, deployment governance | Native privileged console, approval separation, configuration registry, secret references |
| 04 MAD | SRE, OpenTelemetry, SLI/SLO, incident management | Authoritative metrics, tenant/service health, alerts, financial/resource visibility |
| 05 Admissions | Institutional admission models, privacy, human review | Intake, application, eligibility, review, offer and audited student handoff |
| 06 Academic administration | Academic calendars, curriculum, competency frameworks, scheduling | Organization, terms, programme, curriculum, courses, offerings, enrolment and timetable |
| 07 Gradebook and results | Assessment governance, moderation, immutable records | Native grading, moderation, snapshots, release/revocation, transcript/progression |
| 08 Learning and assessment | Learning design, content lifecycle, assessment delivery, activity telemetry | Native course spaces, content, activities, assignments, assessment and feedback |
| 09 Finance | Double-entry accounting principles, payment security, ISO 20022 | Fees, invoices, ledger, verified settlement, refunds, reconciliation and controls |
| 10 Library | NISO circulation/resource sharing, ISO 28560 RFID | Catalogue, holdings, circulation, reservations, fines, licensing and device adapters |
| 11 Student services | Student lifecycle, advising, service management, privacy | Student records, cases, advising, support and service requests |
| 12 Staff and faculty | HR lifecycle, workload and scheduling | Staff profiles, appointments, assignments, availability and approvals |
| 13 Communication | Durable messaging, deliverability, consent/preferences | Notices, announcements, messaging, audience resolution, delivery and receipts |
| 14 Reporting and analytics | Data governance, event semantics, privacy-preserving statistics | First-party analytics, lineage, reporting, secure exports and search |
| 15 PWA and offline | W3C web platform, service workers, local data security | Install/update, scoped persistence, durable sync, explicit conflict handling |
| 16 Device SDK and integrations | Secure device lifecycle, webhook/event patterns, extensibility | ULMS Device SDK, developer APIs, extension registry, capability-based provider adapters |

### Research source register

- Higher-education interoperability capability map: [1EdTech standards portal](https://standards.1edtech.org/). Edu-API, LTI, QTI, CASE, Caliper, Common Cartridge, CLR and Open Badges are optional compatibility research; native ULMS workflows remain independent.
- Assessment portability and accessible item delivery: [QTI 3.0 implementation guide](https://www.imsglobal.org/spec/qti/v3p0/impl/).
- Higher-education enterprise architecture: [UCISA Higher Education Reference Models](https://www.ucisa.ac.uk/Communities/Enterprise-Architecture/HERM) and [EDUCAUSE Higher Education Reference Models](https://library.educause.edu/resources/2021/9/the-higher-education-reference-models).
- Multi-tenant security and noisy-neighbour controls: [OWASP Multi-Tenant Security Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Multi_Tenant_Security_Cheat_Sheet.html).
- Authentication and authorization protocol security: [IETF OAuth 2.0 Security Best Current Practice RFC 9700](https://www.rfc-editor.org/rfc/rfc9700.html).
- Accessibility: [W3C WCAG 2.2](https://www.w3.org/TR/WCAG22/).
- Data protection: [European Commission GDPR principles](https://commission.europa.eu/law/law-topic/data-protection/information-business-and-organisations/principles-gdpr_en).
- AI governance: [EU AI Act education guidance](https://ai-act-service-desk.ec.europa.eu/en/education-and-vocational-training) and [Annex III](https://ai-act-service-desk.ec.europa.eu/en/ai-act/annex-3). Classify by intended purpose; require human oversight and legal review where applicable.
- Database correctness: [MongoDB transactions](https://www.mongodb.com/docs/manual/core/transactions/) and [Change Streams](https://www.mongodb.com/docs/manual/changestreams/). Change Streams do not replace transactional outbox.
- Library interoperability: [NISO NCIP](https://www.niso.org/standards-committees/ncip), [NISO SIP](https://www.niso.org/standards-committees/sip), [ISO 28560-1](https://www.iso.org/standard/85148.html).
- Observability: [OpenTelemetry overview](https://opentelemetry.io/docs/what-is-opentelemetry/) and [semantic conventions](https://opentelemetry.io/docs/specs/semconv/).
- Comparative platform research: [Moodle architecture](https://docs.moodle.org/dev/Moodle_architecture), [Open edX architecture](https://docs.openedx.org/en/latest/developers/concepts/platform_overview.html), and [Sakai project](https://github.com/sakaiproject/sakai). Reuse patterns only where licensing permits; do not copy code without license review.

Research informs design; it does not establish ULMS conformance, certification, legal compliance or production readiness.

## 4. Implementation inventory and acceptance boundaries

Documented primary foundations include:
- React/TypeScript/Vite/Tailwind shell, role workspaces, module explorer, frontend contract/accessibility tests, and MAC/MAD/device interface foundations.
- NestJS/Fastify API, OpenAPI, tenant-aware request context, academic hierarchy/calendar/curriculum/course/offering, admissions/enrolment, assessment/Gradebook and released-results slices.
- OIDC/PKCE and token validation foundations, tenant membership and authorization boundaries, RBAC/ABAC, privileged step-up/grants and audit components.
- MongoDB official driver, tenant-scoped persistence, versioned migrations, replica-set transaction wrapper and transactional outbox/dispatcher.
- Partial learning, finance, library, communications, people, analytics, MAC/MAD, offline and developer-ecosystem policies/contracts/workspaces.

Outstanding end-to-end gates include complete route/permission coverage; production IdP provisioning and session lifecycle; all-domain HTTP replica-set tenant-isolation and concurrency tests; backup/restore and disaster recovery; durable finance and library lifecycles; authenticated announcement delivery; analytics execution and export artifacts; MAC secret/configuration and provider deployment orchestration; MAD authoritative telemetry and alerts; secure offline persistence/replay/device trust; and full responsive browser/accessibility acceptance.

The companion repository documents distinct OIDC, tenant/MongoDB audit and Gradebook vertical slices, plus a static-shell PWA. Its README explicitly states that offline authenticated data, durable queues, conflict resolution and Device SDK/Local Bridge are not implemented. These are useful legacy implementation/evidence assets, not proof of parity with the primary repository.

## 5. Parallel execution priorities

1. **Security foundation:** finish immutable tenant context across HTTP, workers, events, storage, cache and search; complete deny-by-default authorization and route inventory; transactional audit/outbox; production IdP lifecycle.
2. **Data and operations:** enforce least-privilege MongoDB runtime roles; test replica-set rollback, retries, election, cross-tenant negatives and concurrent uniqueness; prove backup/restore, RPO/RTO and recovery.
3. **Academic vertical slices:** complete admissions-to-student handoff, timetable dependencies, learning content/activity/assignment/assessment, gradebook-to-transcript/progression and student/staff lifecycle.
4. **Finance and library:** durable ledger and compensating reversals; verified provider events; payment/refund/reconciliation; copy/loan/hold concurrency; fines and audited posting.
5. **MAC/MAD:** configuration registry and Vercel sync with drift/rollback; secret-provider integration; tenant provisioning saga; authoritative health/resource/finance telemetry and incident alerts.
6. **Communications and analytics:** audience-safe announcements, durable delivery/retry; first-party learning events, source-level authorization, query/index workers, lineage and secure export artifacts.
7. **Offline/device and developer platform:** safe data classification, tenant/device partitioning, encryption, idempotent replay, explicit conflict resolution, device registration/revocation, SDK and extension lifecycle.
8. **Frontend and documentation:** connect every workspace to real APIs; remove only true placeholders after service acceptance; preserve truthful unavailable states; finish WCAG 2.2 and browser/device journeys.

Parallel work is allowed, but dependency gates are mandatory. Never bypass identity, tenant isolation, audit or data integrity to accelerate a downstream feature.

## 6. Shared module acceptance standard

A module can be marked complete only after: real user journeys; authenticated tenant-scoped API; authoritative persistence and migrations/indexes; RBAC/ABAC and audit/outbox; idempotency/concurrency/failure recovery; unit and contract tests; HTTP plus MongoDB replica-set integration and cross-tenant negative tests; browser E2E and accessibility; operational telemetry/runbooks; and synchronized catalogue/docs. Exact-head CI must pass in both repositories. Production acceptance additionally requires live authenticated deployment and operational recovery evidence.

## 7. Two-repository reconciliation rules

- Maintain both repositories; do not force-push, overwrite or blindly copy entire trees.
- Compare default branch heads, open PRs, migrations, dependency versions, domain contracts, tests and docs before each port.
- Map stable 91-module IDs and acceptance evidence explicitly; adapt to each repository's architecture.
- Keep per-repository commit, PR and CI evidence. Passing checks in one repository never substitutes for the other.
- Only declare shared capability parity after both implementations and tests are reconciled. Full file-tree parity has not been established.

## 8. Repository administration blockers

The latest open repository issue reports both main branches unprotected and Dependency Graph enablement unconfirmed. Dependency Review has passed on recent PRs, so do not describe it as universally failing. Inspect and enforce required status checks, code-owner/security review, dependency alerts and least-privilege permissions through the repository owner controls.

## 9. Next execution checkpoint

Revalidate open PR #1070, inspect the latest default-branch heads in both repositories, continue the open whole-project frontend issue and academic calendar lifecycle issue, then deliver the next smallest high-value vertical slice with exact-head tests. Do not claim completion until the shared acceptance standard is met.

---
*Prepared 2026-12-24 from connected repository evidence and current official research references. This document is a research and execution register, not a claim that work described as outstanding has been implemented.*


## 10. Live revalidation and expanded global research — 24 December 2026

### Canonical programme and repository parity
- Re-fetched `docs/modules/catalog.md` on primary main: 91 module rows, 91 unique IDs, 91 In progress, 0 Planned, 0 complete/verified and 0 production-accepted. This is an active-delivery classification, not a completion claim.
- Re-fetched `DOCS/ULMS-91-Module-Catalog.md` on the companion repository. Its content is byte-for-byte identical to the primary catalogue at this checkpoint (same blob SHA `92cd94f3c39f084ada056780593f0849950bbd9e`). This confirms catalogue parity only, not source-tree or runtime parity.
- Current GitHub repository metadata reports admin/maintain/push access for the connected accounts on both `developulms/ulms` and `helloinnovators4/ulms`. This supersedes older read-only/pull-only access notes where they conflict with the current API evidence.
- The GitHub pulls API returned 63 open PRs in the primary repository and 7 in the companion repository; all 69 were drafts at the time checked. Many primary PRs are intentionally stacked; draft status is not acceptance or merge approval.

### Current implementation examples
The primary catalogue and source tree document partial foundations across all 16 workstreams: tenant and identity controls; academic calendar/curriculum/admissions/timetable; learning content/activities/assignments/gradebook; immutable grade review/results/transcript policies; people profiles/documents; fee schedules/payment/refunds/ledger; library resources/circulation/holds/fines; communication audience/templates/preferences; MAC configuration/security/provider/deployment; MAD metrics/health; native event/integration contracts; API/SDK/extensions; IndexedDB/PWA/sync/device policies; worker/backup/recovery; and reporting/search/analytics. All remain in progress and require their own end-to-end acceptance.

### Additional official research refresh
- **Tenant security and asynchronous work:** OWASP's Multi-Tenant Security Cheat Sheet explicitly calls out tenant context injection, cross-tenant leakage, cache/storage/queue isolation, noisy-neighbour controls and tenant-aware asynchronous work. ULMS must bind tenant context to authenticated producers and re-establish and re-authorize it in consumers; cross-tenant worker access must be explicit, minimal and audited. https://cheatsheetseries.owasp.org/cheatsheets/Multi_Tenant_Security_Cheat_Sheet.html
- **Identity security:** IETF RFC 9700 is the current OAuth 2.0 Security Best Current Practice (January 2025). ULMS's identity/session implementation and any optional federation adapters should be reviewed against its updated threat model and deprecated insecure modes. https://www.rfc-editor.org/rfc/rfc9700.html
- **Accessibility:** WCAG 2.2 is a W3C Recommendation (12 December 2024) and should be the acceptance baseline across responsive workspaces, administrative consoles, keyboard/touch interaction and PWA states. Automated checks must be supplemented by human keyboard and assistive-technology testing. https://www.w3.org/TR/WCAG22/
- **Observability:** OpenTelemetry defines vendor-neutral generation, collection and export of traces, metrics and logs; it is not itself a storage/visualization backend. ULMS must retain ownership of telemetry data, retention, access controls and MAD's authoritative operational metrics. Optional OTLP export can be a replaceable boundary, not a runtime dependency. https://opentelemetry.io/docs/what-is-opentelemetry/
- **Education AI governance:** EU AI Act Annex III identifies specific education/vocational-training intended purposes, including admission/access decisions, evaluation of learning outcomes and certain exam-proctoring uses. Classification depends on intended purpose and the listed use case; not every AI feature in an education product is automatically high-risk. ULMS AI features need purpose-specific classification, human oversight, traceability, documentation, risk management and jurisdiction-specific legal review before release. https://ai-act-service-desk.ec.europa.eu/en/ai-act/annex-3 and https://ai-act-service-desk.ec.europa.eu/en/education-and-vocational-training
- **Library technology:** ISO 28560-1:2023 defines RFID data elements and implementation guidance for libraries, while NISO SIP is a widely used interface between integrated library systems and self-service devices. ULMS should implement its own catalogue/circulation/device model and keep optional RFID/SIP adapters at the edge. https://www.iso.org/standard/85148.html and https://www.niso.org/standards-committees/sip
- **Higher-education capability mapping:** 1EdTech's current standards portal distinguishes higher-education Edu-API from K–12 OneRoster and separately maps LTI, QTI, CASE, Caliper, CLR/Open Badges and Common Cartridge. These remain capability maps for ULMS-owned native engines, not mandatory external services. https://standards.1edtech.org/

### CI coverage gap and corrective work
The primary CI, CodeQL, Dependency Review, API-container and repository-governance workflows previously restricted pull-request events to target branch `main`. That prevented stacked PRs targeting intermediate implementation branches from receiving the same checks. A corrective workflow change removing the target-branch restriction was committed across the MAC deployment PR dependency chain (#1066, #1068 and #1078 base/head branches as applicable). Exact-head runs were observed starting for #1066, #1068 and #1078; their results were still pending/in progress at the time of this note. PR #1080's check-run query returned no runs; do not claim it passed. The root and downstream branches must be reconciled in dependency order and exact-head checks must finish before any merge.

### New MAC queue claim acceptance increment
- PR #1080: https://github.com/developulms/ulms/pull/1080
- Adds malformed tenant/operation identifier rejection before entering tenant context and focused tests for tenant-scoped read/write filters, permission denial, stale candidate versions, lost compare-and-set races, active leases and bounded queue/lease limits.
- It is stacked on PR #1078. It does not implement polling, lease heartbeat, step execution, provider side effects, retry/dead-letter processing or rollback.
- Source and test files were fetched back from the PR branch after commit. CI check runs were not returned for #1080 at this checkpoint; tests are not claimed as executed.

No production deployment, external standards certification, legal compliance or complete-module acceptance is inferred from this research/audit.


## Exact-head engineering verification update — 24 December 2026

- **PR #1066:** CI, CodeQL, Dependency Review, API-container and repository-governance checks all passed at the inspected head. The PR remains draft/stack root; no merge or production acceptance is implied.
- **PR #1068:** all five checks passed at its inspected head. It remains draft and depends on #1066.
- **PR #1078:** the initial run found the raw MongoDB boundary allowlist omitted the new dedicated MAC queue repository. The test allowlist was corrected without weakening tenant-scoped reads/writes. The corrected exact-head CI (typecheck, build and all tests), CodeQL, Dependency Review, API-container and governance checks all passed. It remains draft and depends on #1068.
- **PR #1080:** exact-head CI (typecheck, build and all tests), CodeQL, Dependency Review, API-container and governance checks all passed. It adds regression coverage for malformed tenant/operation identifiers, tenant-scoped reads/writes, permission denial, stale versions, compare-and-set races, active leases and bounded queue/lease parameters. It remains draft/stacked and must be reconciled after its parent chain.
- **PR #1081 — ANA-002:** adds strict own-data-property validation for metric definitions and dense native dimension arrays, rejecting symbol/accessor properties, sparse arrays, subclasses and extra array properties. Source/tests were fetched back from the branch. CI, CodeQL and API-container checks were still running at this checkpoint; no pass is claimed yet.
- **CI workflow correction:** the MAC dependency chain now carries pull-request workflow triggers without a main-only target filter. This enables stacked PRs to receive checks when their base branch contains the updated workflows. Exact-head status still must be checked per PR; the change does not retroactively guarantee checks on every historical stack.

All listed PRs remain draft. Passing CI does not authorize merging a draft, replace human review, complete a module, or establish production acceptance.


## 24 December follow-up — privacy hardening and exact-head CI

### Analytics privacy regression
- Primary repository PR #1082: https://github.com/developulms/ulms/pull/1082
- Hardened both metric-dimension and first-party learning-event attribute key checks against common underscored/hyphenated PII variants, including `student_id`, `staff_id`, `national_id`, `date_of_birth` and `passport_number`; added regression cases.
- PR #1082 was opened as a draft. Its five exact-head workflows were queued at the last observation; no CI success is claimed yet.
- The companion repository has the same first-party learning event contract and test paths, so the event-key guard and regression cases were mirrored directly to its main branch. The companion repository does not currently contain the primary repository's metric-definition policy source/test paths; those changes remain primary-only until the corresponding module exists there.

### MAC worker stack exact-head verification
- PR #1078 head `94c534189b0d837ddfdcce494fb20b85b5c0ac96`: CI, CodeQL, Dependency Review, API-container and repository-governance workflows all completed successfully.
- PR #1080 head `f8a2b2bf36a8e6a741bebcfff21a2306b0202ebf`: all five required workflows completed successfully.
- Both remain draft stacked PRs. Passing CI does not authorize merge, does not establish production acceptance, and does not complete the MAC deployment worker lifecycle.

### Additional primary-source research references
- OWASP's current multi-tenant guidance specifically addresses context injection, storage/cache/queue isolation, noisy-neighbour controls, tenant-aware asynchronous work, producer trust and consumer re-authorization. ULMS should use it as a threat-model checklist, not as a product dependency: https://cheatsheetseries.owasp.org/cheatsheets/Multi_Tenant_Security_Cheat_Sheet.html
- OAuth 2.0 integrations and session boundaries should be assessed against IETF RFC 9700 (January 2025), which updates OAuth security threat guidance and deprecates weaker modes: https://www.rfc-editor.org/rfc/rfc9700.html
- WCAG 2.2 remains the W3C Recommendation baseline for responsive browser/PWA and console interfaces; automated checks need manual keyboard, focus, touch-target and assistive-technology validation: https://www.w3.org/TR/WCAG22/
- OpenTelemetry is a vendor-neutral instrumentation/collection/export framework for traces, metrics and logs, not the backend or visualization layer. ULMS retains ownership of telemetry storage, retention, tenant privacy and MAD dashboards: https://opentelemetry.io/docs/what-is-opentelemetry/
- 1EdTech's official standards portal maps Edu-API (higher-education academic enterprise data), LTI (tool launch), QTI (assessment exchange), CASE (competency frameworks), Caliper (learning analytics), CLR and Open Badges (verifiable achievements). ULMS builds its own native domain engines and uses these only as optional format/edge compatibility targets where chosen: https://standards.1edtech.org/
- ISO 28560-1:2023 defines RFID data elements and implementation guidance for library items and circulation. ULMS should keep RFID/device integrations behind a replaceable library-device boundary: https://www.iso.org/standard/85148.html
- EU AI Act Annex III specifically lists certain education uses such as admissions/access decisions, learning-outcome evaluation and exam-proctoring behaviour monitoring. Classification depends on intended purpose and the precise listed use case; do not label every education AI feature high-risk automatically. Obtain legal review for each intended use: https://ai-act-service-desk.ec.europa.eu/en/ai-act/annex-3 and https://ai-act-service-desk.ec.europa.eu/en/ai-act/article-6

These references inform architecture and acceptance criteria; they do not prove ULMS conformance or certification.


## Global architecture research extension — 24 December 2026

### Comparative product and engineering research
- **Moodle:** its documented core-plus-plugin architecture demonstrates how stable extension contracts and consistent install/upgrade/permission handling keep custom functionality out of core. ULMS should reproduce the architectural lesson through its own typed module/extension contracts, permission model, lifecycle and compatibility rules—not Moodle code or APIs. Reference: https://docs.moodle.org/dev/Moodle_architecture
- **Open edX:** its documented mix of a modular platform core, independently deployed applications, React micro-frontends and event-bus messaging illustrates a staged decomposition strategy. ULMS should retain a coherent domain-first core, extract services only where independent deployment is justified, and use its own versioned event envelope and outbox. References: https://docs.openedx.org/en/latest/developers/references/developer_guide/architecture.html and https://docs.openedx.org/projects/openedx-events/en/latest/concepts/event-bus.html
- **Sakai and Canvas:** both are useful open-source product/UX and institutional workflow comparators. Their public descriptions and code/licensing are research inputs only; ULMS must not copy code without a deliberate license review and must not make either platform a runtime dependency. References: https://www.sakailms.org/ and https://github.com/instructure/canvas-lms
- **MongoDB architecture:** MongoDB documents the trade-offs between database-per-tenant and shared collections with a tenant key, warns against one collection per tenant in a shared database, and stresses that shared-collection isolation must be enforced by the application tier. MongoDB multi-document transactions provide ACID guarantees but should be used when atomicity spans documents/collections, not as a substitute for sound document modelling. ULMS's tenant boundary, indexes, replica-set acceptance and per-operation authorization remain mandatory. References: https://www.mongodb.com/docs/atlas/build-multi-tenant-arch/ and https://www.mongodb.com/docs/manual/core/transactions/
- **Security and identity:** OWASP's current multi-tenant guidance highlights tenant-context injection, cross-tenant leakage, cache/storage/queue isolation, noisy-neighbour controls and reauthorization in asynchronous consumers. OAuth/OIDC integrations should be assessed against IETF RFC 9700; standards are design constraints, not external runtime dependencies. References: https://cheatsheetseries.owasp.org/cheatsheets/Multi_Tenant_Security_Cheat_Sheet.html and https://www.rfc-editor.org/rfc/rfc9700.html
- **Accessibility and observability:** WCAG 2.2 is the current W3C Recommendation baseline for browser, PWA and admin interfaces. OpenTelemetry can provide vendor-neutral instrumentation/export, but ULMS must own tenant-safe telemetry storage, retention, access and MAD presentation. References: https://www.w3.org/TR/WCAG22/ and https://opentelemetry.io/docs/what-is-opentelemetry/
- **Education data exchange:** Edu-API, LTI, QTI, CASE, Caliper, CLR and Open Badges remain optional compatibility/export targets only. ULMS develops its own academic, learning, assessment, analytics and credential engines; no 1EdTech hosted API or service is required. References: https://standards.1edtech.org/ and https://openbadges.org/build
- **Library/device standards:** ISO 28560-1:2023 is a useful RFID data-format reference; device and circulation support should sit behind ULMS-owned replaceable hardware/protocol adapters. Reference: https://www.iso.org/standard/85148.html
- **EU AI governance:** Annex III includes certain intended educational uses involving admission/access, learning-outcome evaluation, education-level placement and test-behaviour monitoring. Risk classification is purpose- and use-case-specific; ordinary analytics or every AI feature is not automatically high-risk. Each proposed AI workflow needs purpose definition, impact assessment, human oversight, traceability and legal review. References: https://ai-act-service-desk.ec.europa.eu/en/ai-act/annex-3 and https://ai-act-service-desk.ec.europa.eu/en/ai-act/article-6

### Architecture decisions retained for ULMS independence
1. Native domain models, APIs, persistence, workflows, authorization and UI remain ULMS-owned.
2. External standards are optional interchange formats, conformance targets or edge adapters; they are not mandatory upstream APIs.
3. Multi-tenant boundaries are derived from authenticated server context and re-established/reauthorized in every worker; tenant IDs supplied by clients are never authority.
4. MongoDB remains native: controlled collection strategy, tenant-aware indexes, migrations, replica-set transactions, outbox/inbox and recovery tests.
5. Extension points must be versioned, permissioned, observable, resource-bounded and revocable; no extension can bypass tenant isolation or audit.
6. Accessibility, privacy, security, operational resilience and evidence-based acceptance are release gates across every workstream.

### PR #1082 — additional privacy guard coverage
- The analytics privacy draft now additionally rejects common student/learner/staff/employee/person/user identifier and number variants, national identifiers, passport numbers and birth-date field names in metric dimensions and telemetry attribute keys.
- Regression tests were expanded in the primary PR branch. The first-party learning-event source and tests were mirrored to companion main because those exact paths exist there; metric-definition policy paths are still absent from the companion repository and were not fabricated.
- Latest exact-head primary PR #1082: `55f0aa1abb940efb8473646607747d94b5e855c6`. At this checkpoint Dependency Review and Repository Governance passed; ULMS CI, CodeQL and API-container workflows were still running. No full CI pass is claimed until all five finish.
- PR remains draft and unmerged. The change is a privacy-contract hardening increment, not a complete analytics module or a substitute for source-workflow authorization, persistence, retention and query-path controls.

These research findings inform ULMS's own design. They do not establish certification, legal compliance, production readiness or completed module acceptance.

## Follow-on research and tenant-boundary implementation checkpoint — 24 December 2026

### Additional global research
- MongoDB's current multi-tenant guidance differentiates shared collections in one database, separate databases per tenant and separate deployments. The shared-collection pattern relies on application-tier tenant enforcement; the documentation warns against one collection per tenant in one database. The architecture must be selected by tenant scale, workload, customization and isolation requirements, with an explicit migration path as requirements evolve. References: https://www.mongodb.com/docs/atlas/build-multi-tenant-arch/ and https://www.mongodb.com/docs/manual/core/moveable-collections/multi-tenant/
- MongoDB Search also documents tenant-aware search index patterns and isolation assumptions. Search/index filtering must not be mistaken for authorization; every search request still needs trusted tenant scoping and post-query access controls. Reference: https://www.mongodb.com/docs/search/deployment/multi-tenant-architecture/
- OWASP's refreshed multi-tenant guidance calls out tenant-aware queue depth, concurrency, retries, dead-letter access, idempotency and consumer-side reauthorization. ULMS worker consumers must treat shared queues as transport, not as tenant security boundaries. Reference: https://cheatsheetseries.owasp.org/cheatsheets/Multi_Tenant_Security_Cheat_Sheet.html
- MongoDB multi-document transactions provide ACID guarantees, but single-document atomicity and deliberate data modelling should be preferred where sufficient. Transactions are required only where a workflow needs atomic changes across documents/collections; they do not replace idempotency, outbox delivery, retries or recovery. Reference: https://www.mongodb.com/docs/manual/core/transactions/
- Open edX's 2026 impact report highlights continued investment in composable frontend architecture, plugin slots, documented APIs and permission architecture. This supports ULMS's modular workspace and governed extension direction, while ULMS remains independent of Open edX services. Reference: https://openedx.org/wp-content/uploads/2026/11/2026-Digital-Impact-Report.pdf

### PLT-001 tenant-context guard hardening — draft PR #1085
- Identified a validation mismatch: the HTTP tenant guard previously used Array.prototype.some() for membership validation, which skips sparse-array holes, and did not enforce the same identifier length, membership-count, duplicate and accessor constraints as the downstream tenant-context service.
- Added request-boundary validation for bounded subject/tenant identifiers, a maximum of 100 memberships, ordinary dense arrays, unique memberships, and own enumerable data properties. Accessor-backed claims are rejected without invoking getters. An explicitly present active-tenant claim must be a bounded member of the authenticated membership list.
- Added regression tests for duplicate, sparse, decorated, oversized and accessor-backed claims, plus invalid subject and active-tenant claims.
- Primary PR: https://github.com/developulms/ulms/pull/1085 — draft, not merged. The branch is based directly on main and changes only the guard and focused test. Exact-head CI is pending/awaiting workflow results; no test pass is claimed yet.
- The companion repository did not expose the same guard/test paths at the checked paths; no duplicate implementation was fabricated. Its catalogue and research documentation continue to be synchronized where matching files exist.

### PR #1082 validation correction
- The analytics privacy branch was rebased onto the then-current mainline at head f351f09e68aca73a9646a6dfa6757133ca9ef822. API-container, Dependency Review and Repository Governance had passed; ULMS CI and CodeQL were still running at the last inspection. PR remains draft. The earlier head 55f0aa1... recorded in the previous checkpoint is superseded and must not be treated as the current head.

These changes are partial security hardening increments. They do not complete PLT-001 or analytics, and they do not establish production acceptance, certification or compliance.

## CI completion update — 24 December 2026
- Correction to the earlier PR #1082 pending-status note: exact-head workflows for head f351f09e68aca73a9646a6dfa6757133ca9ef822 subsequently completed successfully across all five required checks: ULMS continuous integration, CodeQL, dependency review, API container image and repository governance. PR #1082 remains a draft and unmerged.
- PR #1085 was rebased onto the current mainline after the catalog and audit documentation commits. Its rebased head is 5e1d5e167412b0e55e7c6a33e21a4eea9f325b46, one commit ahead and zero behind main at the time of rebasing. Its exact-head workflows must be rechecked; previous workflow results belong to the superseded head and are not validation evidence for the rebased commit.

## Final branch-head correction — 24 December 2026
- PR #1085 was rebased after the catalogue and audit documentation commits. The current head at this checkpoint is ff7afbd8b194531af44285fd1143f431bf63c2ad, one commit ahead and zero behind main.
- On this exact head, API container image, dependency review and repository governance have passed. ULMS CI and CodeQL remain in progress; the MongoDB replica-set setup completed in CI and the workspace setup is underway. No full exact-head validation is claimed yet.
- PR #1082's five required checks have all passed on head f351f09e68aca73a9646a6dfa6757133ca9ef822; it remains a draft and unmerged.

## Additional global research and implementation update — 24 December 2026

### Multi-tenant and database architecture
- MongoDB's current official guidance distinguishes a database per tenant from shared collections with a tenantId field. It advises choosing based on tenant count, workload uniformity, isolation and customization needs, and warns against a collection-per-tenant pattern within one database. Shared collections require strict application-tier enforcement for every query; database-per-tenant can offer stronger database-user boundaries for smaller/stable tenant populations. https://www.mongodb.com/docs/atlas/build-multi-tenant-arch/
- MongoDB documents multi-document ACID transactions across replica sets and sharded clusters, while recommending document-level atomicity and deliberate data modelling where sufficient. ULMS should use transactions for real multi-document invariants, not as a substitute for idempotency or recovery. https://www.mongodb.com/docs/manual/core/transactions/
- MongoDB's Node driver supports multiple connections for data separation and architecture-specific connection pools; this is a design option, not a reason to create unbounded per-tenant pools. https://www.mongodb.com/docs/drivers/node/current/connect/multiple-connections/

### Security, scale and operations
- OWASP's current multi-tenant cheat sheet highlights tenant-context injection, cross-tenant leakage, queue/cache/storage poisoning, offboarding gaps, noisy neighbours and tenant-aware asynchronous resource controls. ULMS workers must reauthorize tenant context at consumption and enforce per-tenant quotas at queues and shared bottlenecks. https://cheatsheetseries.owasp.org/cheatsheets/Multi_Tenant_Security_Cheat_Sheet.html
- NIST's August 2026 initial public draft on multi-cloud architecture identifies identity, telemetry, configuration/change management, data protection and compliance as difficult cross-provider control planes. ULMS should model hosting providers behind native provider adapters and preserve one ULMS policy/audit plane; the draft is research input, not a certification requirement. https://www.nist.gov/news-events/news/2026/08/multi-cloud-architecture-challenges-draft-ir-8613-available-public-comment

### Accessibility and AI governance
- W3C recommends using WCAG 2.2 to maximize future applicability; its additions include focus visibility, target size and accessible authentication considerations. ULMS UI acceptance should include keyboard, focus, touch target, zoom/reflow and accessible authentication checks. https://www.w3.org/TR/WCAG22/
- EU AI Act Annex III includes specific education and vocational-training AI intended uses, such as systems used to determine access/admission, evaluate learning outcomes, assess appropriate education level, or monitor prohibited behaviour during tests. Classification depends on intended purpose and the Act's applicable conditions/exceptions; not every educational AI feature is automatically high-risk. https://eur-lex.europa.eu/eli/reg/2024/1689/2026-07-27/eng

### New implementation evidence
- Primary PR #1085 exact head 39fab47a82b194bad4c26991b6f0ef73130186ec passed all five required workflows: ULMS CI, CodeQL, dependency review, API container image and repository governance. It remains a draft and unmerged.
- Primary PR #1086 introduces COM-005 in-app preference enforcement and explicit UI delivery-capability messaging. Draft; exact-head validation pending.
- Companion notifications currently use a separate apps/api/src/communications implementation and do not yet have the same preference persistence/API contract. This is a known source-parity gap, not an excuse to fabricate identical file paths.

No module is promoted to complete and no production acceptance or deployment is claimed.

### Interoperability, identity, observability and library technology — additional research
- 1EdTech's standards portfolio covers higher-education enterprise data exchange (Edu-API), tool launch and integration (LTI), K–12 roster interchange (OneRoster), assessment exchange (QTI), credentials (Open Badges/CLR) and learning analytics (Caliper). These define useful data shapes, workflows and interoperability tests; ULMS will implement native domain models and services and offer optional compatibility adapters rather than depend on 1EdTech APIs. https://standards.1edtech.org/ and https://www.1edtech.org/standards/edu-api
- IETF RFC 9700 (January 2025) is the current OAuth 2.0 Security Best Current Practice, updating the threat model and deprecating insecure modes. ULMS identity and API authorization design should be assessed against its current recommendations while keeping ULMS's own identity, policy and audit plane. https://datatracker.ietf.org/doc/html/rfc9700
- OpenTelemetry is a vendor-neutral framework/toolkit for generating, collecting and exporting traces, metrics and logs; it is not itself a telemetry storage or visualization backend. ULMS should keep the telemetry pipeline portable and retain ownership of retention, access control, tenant-safe labels and MAD visualization. https://opentelemetry.io/docs/what-is-opentelemetry/
- ISO 28560-1:2023 defines RFID data elements and implementation guidance for library items, including circulation and inter-library loan use cases. ULMS library RFID should be a replaceable hardware/protocol adapter around the native catalog and circulation model. https://www.iso.org/standard/85148.html
- GDPR Article 25 requires data protection by design and by default, including appropriate technical and organisational measures and data minimisation. ULMS needs privacy-by-design controls for academic, financial, identity, analytics and notification data, with tenant-specific retention and access governance. https://eur-lex.europa.eu/eli/reg/2016/679/oj/eng/

## Exact-head CI and remediation correction — 24 December 2026
- PR #1085: the earlier head 39fab47a82b194bad4c26991b6f0ef73130186ec passed all required workflows. It was subsequently rebased onto the latest mainline to avoid accumulating documentation drift. Current head is 78dcaf41f522de8280d2a8c0b742ee33f7b03221. On this head, repository governance passed; dependency review was queued; ULMS workspace CI, API-container build and TypeScript/JavaScript analysis were still running at the last inspection. Prior-head successes are not current-head acceptance.
- PR #1086: CI on its earlier head found a TypeScript contract error because the preference document interface omitted the required tenantId field from TenantOwnedDocument. The interface was corrected and the branch rebased onto latest mainline. Current head is 7735b4cfeb3e9ca07ec566a4d7b447a351c6c306. Repository governance and dependency review passed; workspace typecheck/build/tests, API-container build and TypeScript/JavaScript analysis were still running at the last inspection. The earlier typecheck failure is fixed in the current branch; current-head validation remains pending.
- PR #1078 and #1080 continue to have all six observed check runs successful on their inspected heads; both remain draft and unmerged.
- PR #1082 continues to have all six observed check runs successful on head f351f09e68aca73a9646a6dfa6757133ca9ef822; it remains draft and unmerged.

No production deployment or production acceptance was performed in this checkpoint.

## Final check-state refresh — 24 December 2026
- PR #1085 current inspected head 03b0c15323fb0a8d3e8901fc6572816c6955f720: all six check runs completed successfully (workspace typecheck/build/tests, CodeQL, TypeScript/JavaScript analysis, API container image, dependency review and required governance documents). The PR remains draft and unmerged; passing CI is not production acceptance.
- PR #1086 current inspected head 0309ab7c071338df05e0191345dec04f3d36e084: CodeQL, TypeScript/JavaScript analysis, API container image, dependency review and required governance documents completed successfully. Workspace typecheck and build passed; its test step was still running at the last inspection. The earlier tenantId type error is fixed. The PR remains draft and unmerged.
- PRs #1078 and #1080 each have all six observed check runs successful on their inspected heads; both remain draft and unmerged.
- PR #1082 has all six observed check runs successful on its inspected head; it remains draft and unmerged.

No module has been marked complete; no production deployment or production acceptance was performed.

## Final CI completion — 24 December 2026
- PR #1086 head 0309ab7c071338df05e0191345dec04f3d36e084 subsequently completed all six observed check runs successfully: workspace typecheck/build/tests, CodeQL, TypeScript/JavaScript analysis, API container image, dependency review and required governance documents. It remains draft and unmerged.
- PR #1085 head 03b0c15323fb0a8d3e8901fc6572816c6955f720 also completed all six observed check runs successfully. It remains draft and unmerged.
- Passing CI validates these change sets against their configured workflows only. It does not complete the affected module, establish production acceptance or constitute a deployment.

## 8. Live delivery evidence refresh — 24 December 2026

### Canonical inventory
The current mainline catalogue contains 91 unique atomic module rows: 91 are classified In progress, 0 Planned, 0 fully implemented and verified. This is a tracking state only. It does not mean all 91 modules have a working implementation. Each row still has explicit completion/acceptance gaps, and none is production-accepted.

### New mainline security merge
Primary PR #1085 merged to main as `aabf1aae2b999483930ac8c66e2696a65b65a719`. It hardens the HTTP tenant-context guard against malformed authenticated subject and tenant-membership claims: bounded identifiers, a maximum membership count, duplicate/sparse/decorated/custom-prototype array rejection, safe own-data-property reads that do not invoke getters, and validation of an explicitly supplied active-tenant claim. Its exact-head CI, CodeQL, dependency review, API-container and repository-governance workflows all completed successfully. This is a PLT-001 request-boundary hardening increment only; it does not close repository-level isolation, worker context, lifecycle or production acceptance.

### Notification preference enforcement — not yet merged
Primary PR #1086 implements transactional recipient in-app preference enforcement, durable suppression events and honest UI messaging about unavailable email/push adapters. Its exact-head CI, CodeQL, dependency review, API-container and governance workflows all passed. However, after PR #1085 merged, #1086 was 7 commits behind main and GitHub reported it non-mergeable. It remains unmerged; do not treat its implementation as mainline. The patch must be reapplied/rebased on current main and exact-head checks rerun before merge.

### MAC deployment worker chain
Primary PRs #1078/#1080 add tenant-scoped privileged queue discovery/lease claims and acceptance coverage; #1079 adds a fail-closed credential-broker boundary; #1076/#1077 bind execution audit to worker identity and lease history; #1084 adds fail-closed recovery/heartbeat policy. The #1084 exact-head five workflows passed, but it is a draft stacked on its parent branch. Persistent polling, provider execution, credential-vault adapter, durable retry scheduling, dead-letter persistence, rollback and staging acceptance remain unimplemented or unverified. Do not infer a live deployment engine from queue/lease policy slices.

### Companion repository activity
Companion PR #361 adds the 24 December research audit. At the latest check, its CI and CodeQL were still running while dependency review and governance had passed. Companion PR #360 starts COM-005 recipient preference enforcement; its exact-head CI/security/governance workflows were queued. Neither is merged or accepted at this checkpoint. The companion repository's own source tree and tests must be audited independently; catalogue or research parity is not code parity.

## 9. Research source refresh and engineering implications

- **Edu-API v1.0** is a final 1EdTech specification for exchange between higher-education administrative and teaching/learning systems. ULMS should use its domain coverage as research input for an internally owned institutional data fabric; optional adapters can exchange institution/course/enrolment/outcome records. Sources: https://www.1edtech.org/standards/edu-api and https://standards.1edtech.org/edu-api/.
- **LTI 1.3** describes secure learning-tool launch and service integration, including OAuth 2.0 and OpenID Connect concepts. ULMS should implement its own native tool runtime and capability broker; LTI compatibility should remain optional. Sources: https://www.1edtech.org/standards/lti and https://standards.1edtech.org/lti/.
- **QTI 3.0** supports exchange of assessment items, tests, usage data and results; its implementation guidance includes accessibility and portable interactions. ULMS should own item authoring, item bank, delivery, scoring and moderation engines and add validated import/export. Sources: https://www.1edtech.org/standards/qti/index and https://www.imsglobal.org/spec/qti/v3p0/impl/.
- **Caliper Analytics** provides a shared vocabulary and framework for learning activity data. ULMS should keep first-party event contracts, source authorization, retention and learner analytics under its own governance. Source: https://www.1edtech.org/standards/caliper.
- **Open Badges 3.0 / CLR** model verifiable achievement claims and portable learner records. ULMS must own issuer authorization, signing-key lifecycle, consent, revocation/status, evidence and verification; compatibility formats are optional. Sources: https://www.1edtech.org/standards/open-badges and https://www.1edtech.org/standards/clr.
- **W3C Verifiable Credentials 2.0** is a current credential data model; it is a format/security research input, not a requirement to outsource the authoritative student record. Source: https://www.w3.org/TR/vc-data-model/.
- **EUDI Wallet** implementation toolbox contains the Architecture and Reference Framework, reference implementation and technical standards; education/professional qualification use cases are among large-scale pilots. ULMS should build issuer and verifier services and let the learner consent to disclosure to an external wallet. Source: https://digital-strategy.ec.europa.eu/en/policies/eudi-wallet-toolbox.
- **MongoDB** confirms multi-document ACID transactions and change streams on replica sets/sharded clusters. ULMS acceptance must exercise real replica-set behavior, including retries, rollback, failover and outbox consistency. Sources: https://www.mongodb.com/docs/manual/core/transactions/ and https://www.mongodb.com/docs/manual/changestreams/.
- **OWASP ASVS 5.0** is a stable application-security verification framework. Use it as a traceable control catalogue alongside API-specific threat cases and tenant-isolation negative tests. Source: https://asvs.owasp.org/.
- **OpenTelemetry** is instrumentation/collection/export for traces, metrics and logs, not the backend or dashboard. ULMS owns telemetry storage, access control, retention, alerting and MAD visualization. Source: https://opentelemetry.io/docs/what-is-opentelemetry/.
- **WCAG 2.2** is a W3C Recommendation; use it as the target for keyboard, focus, touch target, accessible authentication and responsive interface acceptance. Source: https://www.w3.org/TR/WCAG22/.

## 10. Immediate next engineering wave

1. Reapply #1086's COM-005 preference-enforcement patch on the current primary mainline, preserve concurrent changes, rerun exact-head CI/security/governance and merge only if GitHub reports mergeable and all required checks pass.
2. Continue MAC queue execution from fenced claims into persistent poller, tenant-context re-entry, idempotent step execution, secret-broker adapter certification, retry/reconciliation/dead-letter and rollback; never execute a provider call without verified ownership and bounded lease.
3. Continue the planned/partial module wave: OFF-002 durable tenant-partitioned persistence; OFF-003 sync/replay; OFF-004 domain conflict decisions; LRN-002/003/004; REC-001/002/003; LIB-001–005; FIN-001–007; COM-001–005; ANA-001–004; DEV/INT/OPS; and MAC/MAD. Each increment must be grounded in its actual current source tree and module acceptance matrix.
4. Keep companion code ports separate from primary mainline changes. Port only after comparing source contracts, dependencies, migrations, UI and tests; run the companion's own exact-head workflows.
5. Update the frontend module explorer and module acceptance register from evidence, never by promoting status labels alone.

No new source-code feature, staging deployment, production migration, provider certification or whole-module acceptance is claimed by this research addendum.

## 11. Mainline implementation refresh — 24 December 2026

Two additional partial module increments are now merged into primary main:

- **COM-005 / PR #1088:** merged as `93ffe39f19ace03fb1ed9950222e28122d544a5a` after exact-head CI, CodeQL, dependency review, API-container and repository-governance all passed. Recipient in-app preferences are read inside the tenant-scoped notification transaction. Optional in-app messages are suppressed when opted out, with a durable suppression outbox event; mandatory system notices remain deliverable. The UI accurately states that email/push adapters are not active. Remaining: provider-neutral dispatch, consent/version history, provider privacy controls, receipts/retries/dead-letter, replica-set and browser acceptance.
- **ANA-002 / PR #1090:** merged as `45913fa5b4bcaa2fec864e68610b744702d2fbc0` after all five exact-head workflows passed. Metric definitions now reject symbol, hidden, unknown and accessor-backed properties without invoking getters; dimension arrays must be dense native arrays with unique bounded non-sensitive fields. First-party event and metric sensitive-field guards cover camelCase, snake_case and hyphenated student/learner/staff/employee/person/user identifiers, national identifiers, passports, birth dates and contact fields. Remaining: analytics execution, persistence, source authorization, aggregation, retention, MAD visualisation and complete acceptance.

The original PR #1086 and rebased PR #1087 were closed as superseded by #1088. Original analytics PRs #1081/#1082 and intermediate rebased PR #1089 were closed as superseded by #1090. Their replacement changes are now on mainline; the closures do not remove the merged implementation.

## 12. Additional global security and event research

- **WebAuthn Level 3** became a W3C Recommendation on 25 August 2026. It specifies public-key credentials scoped to a relying party, user-agent mediation and user-consent-preserving authenticator operations. ULMS should research passkey-based MFA and phishing-resistant privileged step-up, while retaining account recovery, device revocation, session binding and institutional policy in ULMS-owned IAM. Sources: https://www.w3.org/TR/webauthn-3/ and https://www.w3.org/news/2026/web-authentication-an-api-for-accessing-public-key-credentials-level-3-is-now-a-w3c-recommendation/.
- **NIST SP 800-207 Zero Trust Architecture** emphasizes resource-focused protection and no implicit trust based on network location or asset ownership. ULMS should apply continuous subject, tenant, workload and device verification to API routes, async workers, integrations and device sessions. Sources: https://csrc.nist.gov/pubs/sp/800/207/final and https://pages.nist.gov/zero-trust-architecture/.
- **CloudEvents** provides a common event envelope for interoperable event metadata. ULMS can use its concepts as an optional wire-format profile while owning the internal event registry, schema evolution, delivery, replay, idempotency, privacy and tenant-scoped authorization. Sources: https://github.com/cloudevents/spec and https://www.cncf.io/announcements/2024/01/25/cloud-native-computing-foundation-announces-the-graduation-of-cloudevents/.

These are research inputs and design constraints, not evidence that passkeys, a complete zero-trust control plane or CloudEvents-compatible event exchange has already been implemented or certified.

## 13. Current cross-repository COM-005 port

The companion repository's COM-005 feature is being re-applied on a fresh current-main branch as PR #362 after its first CI run exposed two test-assumption issues caused by the new preference panel's independent alert and the inbox section's missing named landmark. The branch now adds an accessible named inbox region and scopes existing tests to that region. Its fresh exact-head CI/CodeQL/dependency/governance workflows are still running; no companion merge or acceptance is claimed yet. Companion code remains independently implemented in its NestJS `apps/api` architecture.

## 14. Companion repository COM-005 parity update — 24 December 2026

Companion PR #362 has now merged as `a0675e80893942a0b86c1666d8afad03b0b8c5e1`. Its exact-head ULMS CI (including unit/browser tests and a three-member MongoDB replica-set transactional rollback job), CodeQL, dependency audit and repository governance all passed. It adds authenticated tenant-context-bound preference GET/PUT APIs, strict tenant-scoped MongoDB persistence/migration, mandatory system notices, optimistic concurrency, audit/outbox, recipient-aware optional in-app suppression and an authenticated preference workspace. This is a partial COM-005 implementation; consent/version history, provider-neutral email/push/SMS delivery, receipts/retries/dead-letter, provider privacy controls and production acceptance remain outstanding.

The companion's earlier PR #360 is closed as superseded. Both repositories now contain an independently implemented COM-005 preference capability in their respective NestJS API architectures. This is functional parity for the current slice, not identical source code or full module parity. Both catalogue mirrors and frontend module-catalogue data show 91 In progress / 0 Planned; the companion acceptance register shows 0 verified.


## Live revalidation and independent-technology execution update — 24 December 2026 (11:20 UTC)

### Current canonical inventory and cross-repository correction
- Primary mainline `docs/modules/catalog.md` is the canonical 91-module register: 91 In progress, 0 Planned, 0 whole modules verified complete, 0 production-accepted. "In progress" means partial or active delivery, not completion.
- A live fetch found that the companion catalogue mirror had drifted from the primary file despite an earlier parity note. The companion mirror `DOCS/ULMS-91-Module-Catalog.md` has now been replaced with the canonical primary catalogue and fetched back. Both catalogue files now have identical blob SHA `f4e0c7008d4eac1a7d2127637823790d8f8d0d60`. This proves catalogue-document parity only, not source-code/runtime parity.
- Current open pull request search: primary repository 64 open, all 64 draft; companion repository 7 open, all 7 draft. No non-draft PR was available to merge. Draft stacks must be reviewed in dependency order; do not convert or merge them merely to reduce queue size.
- Repository metadata currently confirms admin/maintain/push access for the connected accounts on both repositories. Mainline workflow status and PR-head workflow status must be checked separately.

### New security correction on MAC worker recovery
- Primary PR #1084: https://github.com/developulms/ulms/pull/1084
- Review of `services/api/src/mac/mac-deployment-worker-recovery-policy.ts` found that a typed recovery context could still be influenced by inherited fields or accessor-backed properties. The validator enumerated own string keys but then read values normally, which could invoke getters; inherited fields were not excluded.
- Updated the PR branch to require a plain or null-prototype record, allow only the exact expected own keys, and accept only enumerable data descriptors. Getter/setter-backed fields, inherited values, symbols, non-enumerable extras and malformed objects now fail closed. Descriptor/proxy exceptions are caught and rejected. Added regression tests verifying inherited fields are rejected, getters are not invoked, and symbol/non-enumerable properties are rejected.
- Latest PR head after the code and test commits: `57a362477004d1db490f05d1cff01662d681d73e`. Five workflows (ULMS CI, CodeQL, dependency review, API container and repository governance) were queued when checked. They have not yet been confirmed passing. The PR remains a draft stacked on the MAC queue-claim work. This is a security-policy/test increment only; it does not implement the persistent worker poller, provider executor, durable retry/dead-letter store, cancellation persistence, reconciliation engine or rollback.
- Companion code was not fabricated: this specific MAC worker recovery path is being developed in the primary repository and its presence/parity in the companion must be established through an explicit code-and-test mapping before porting.

### Global research refresh: standards, governance and independent implementation
- **1EdTech interoperability portfolio:** the official portal currently separates Edu-API (higher-education administrative exchange), LTI 1.3 (secure platform/tool launch and service access), QTI (assessment representation/delivery), CASE (competency frameworks), Caliper (learning activity analytics), Common Cartridge, CLR and Open Badges. ULMS uses these as capability research only. ULMS-native academic records, tool registry/launch broker, assessment authoring/delivery/scoring, event model, competency registry and credential lifecycle must be developed and operated independently. Optional import/export bridges are isolated, replaceable edge adapters; disabling every bridge must not disable ULMS workflows. https://standards.1edtech.org/ and https://standards.1edtech.org/lti/
- **Specification licensing and IP:** 1EdTech's specification licence states that its produced materials are copyrighted, requires attribution for permitted specification use, grants a defined licence to develop products implementing specifications, and does not generally grant rights to modify or create derivative specification documents. Patent/IP notices also need review. ULMS should author its own specifications, requirements, data models and code; never copy 1EdTech specification text, diagrams, certification assets or source code without the relevant permission and legal review. This is an engineering/IP governance control, not a reason to rely on any 1EdTech service. https://www.1edtech.org/standards/specification-license and https://standards.1edtech.org/guides/governance
- **Verifiable credentials:** W3C Verifiable Credentials Data Model v2.0 became a W3C Recommendation on 15 May 2025. It describes issuer, holder and verifier roles, machine-verifiable claims and privacy/security considerations. ULMS should build its own credential issuance, holder export, verifier, status/revocation and key-custody services; compatibility formats can remain optional. https://www.w3.org/TR/vc-data-model/ and https://www.w3.org/news/2025/the-verifiable-credentials-2-0-family-of-specifications-is-now-a-w3c-recommendation/
- **Accessibility:** WCAG 2.2 is a W3C Recommendation (12 December 2024) and W3C encourages using the most current WCAG version. Acceptance must include keyboard operation, visible focus, target size, reflow/zoom, accessible authentication, screen-reader semantics and manual evaluation across responsive and PWA states. https://www.w3.org/TR/wcag/
- **Observability:** OpenTelemetry is a vendor- and tool-neutral framework/toolkit for generating, collecting and exporting traces, metrics and logs; it is not itself a storage or visualization backend. ULMS must own telemetry storage, retention, tenant privacy, alert policy and MAD dashboards. Optional OTLP export is replaceable and not a mandatory dependency. https://opentelemetry.io/docs/what-is-opentelemetry/ and https://opentelemetry.io/docs/concepts/semantic-conventions/
- **Identity security:** IETF RFC 9700 is OAuth 2.0 Security Best Current Practice (January 2025). Review native ULMS session/token boundaries and any optional federation adapters against its current threat model and deprecated insecure modes. https://www.rfc-editor.org/rfc/rfc9700.html
- **Tenant security:** OWASP's multi-tenant guidance emphasizes deriving tenant authority from verified identity, re-authorizing asynchronous consumers, isolating queues/caches/storage, and auditing explicit cross-tenant access. A tenant identifier in a client header or job payload is not authority. https://cheatsheetseries.owasp.org/cheatsheets/Multi_Tenant_Security_Cheat_Sheet.html
- **MongoDB correctness:** multi-document transactions provide ACID guarantees across operations/collections when required; document-level atomicity and deliberate modelling should be preferred where sufficient. Change Streams expose replica-set/sharded deployment data changes but do not replace the transactional outbox, idempotent consumers or application authorization. https://www.mongodb.com/docs/manual/core/transactions/ and https://www.mongodb.com/docs/manual/changestreams/
- **Higher-education capability modelling:** UCISA's Higher Education Reference Models provide generalized business/data architecture for a whole-institution view. Use them to test whether ULMS scope covers institutional capabilities beyond student learning, while retaining ULMS's own domain model and governance. https://www.ucisa.ac.uk/Communities/Enterprise-Architecture/HERM
- **Modular learning platform research:** Open edX documents a platform core supported by independently deployed applications and micro-frontends. Moodle documents a core/plugin model. ULMS should learn the lessons of bounded extension contracts and staged decomposition, but keep its approved React/TypeScript and NestJS/Fastify architecture, its own extension registry, permission enforcement and versioned event contracts. https://docs.openedx.org/en/latest/developers/references/developer_guide/architecture.html and https://docs.moodle.org/dev/Moodle_architecture

### Global ecosystem architecture decision
The product has three distinct levels:
1. **ULMS-native core:** original domain models, internal service contracts, event envelope, workflow engines, identity, authorization, persistence, SDKs and control planes owned and operated by ULMS.
2. **Optional compatibility edge:** import/export or partner protocol adapters, individually enabled by an institution, isolated from core workflows and replaceable without data loss.
3. **Independent acceptance:** ULMS-owned fixtures, validators, conformance tests, tenant-isolation tests and operational drills. Do not claim certification by an external standards body unless a formal certification process has actually been completed.

### Next parallel execution slices
- Continue the existing in-progress work in tenant-context and MAC deployment worker stacks; do not reset or replace active branches.
- In parallel, advance dependency-safe partial work in admissions/student handoff, timetable-to-course-offering dependencies, assignment/submission lifecycle, finance reconciliation/ledger persistence, library circulation concurrency, communication delivery, analytics query/export execution, PWA conflict persistence and device-key lifecycle.
- Every slice must include an identified module ID, code path, authenticated API, tenant-scoped persistence, permission/audit/outbox checks, failure/concurrency tests, browser journey and synchronized documentation.
- Run exact-head CI after each branch update. Keep results tied to the exact commit; do not carry a previous head's green checks forward after a rebase or new commit.
- No production deployment, external standards certification, legal compliance, full source-tree parity or whole-module acceptance is inferred from this update.

*This addendum records verified research and repository activity at the stated checkpoint. It does not claim that all remaining modules have been implemented.*


## Global research refresh and parallel engineering checkpoint — 24 December 2026

### Whole-university architecture research

The research baseline is expanded beyond LMS/SIS into the whole institution. UCISA's Higher Education Reference Models provide business-capability and data-reference models intended to describe a whole-institution view, map institutional objectives to people/process/information/technology, and identify common data concepts and ownership. ULMS uses this only as a completeness checklist; it will maintain its own domain vocabulary, capability model, canonical data contracts and governance. Source: https://www.ucisa.ac.uk/Communities/Enterprise-Architecture/HERM and https://www.ucisa.ac.uk/communities/enterprise-architecture/herm/

### Independent technology research crosswalk

- **Learning platform modularity:** Open edX documents a platform core supported by independently deployed applications and React micro-frontends. This is a useful decomposition lesson; ULMS retains its approved React/TypeScript and NestJS/Fastify architecture and owns its extension/runtime contracts. Source: https://docs.openedx.org/en/latest/developers/references/developer_guide/architecture.html
- **Interoperability capability landscape:** 1EdTech's current standards catalogue distinguishes Edu-API (higher-education academic enterprise data), LTI (trusted tool launch), QTI (assessment exchange), CASE (competency frameworks), Caliper (learning activity analytics), CLR and Open Badges (portable achievements). These are research references and optional edge compatibility targets only; no ULMS core workflow may require a 1EdTech API or hosted service. Source: https://standards.1edtech.org/ and https://www.1edtech.org/specifications
- **Credentials:** W3C Verifiable Credentials Data Model v2.0 is a W3C Recommendation dated 15 May 2025 and describes issuer, holder and verifier roles, claims and security/privacy considerations. ULMS will implement its own issuer, credential store/export, verifier, status/revocation and key custody; external format support is optional. Source: https://www.w3.org/TR/vc-data-model/
- **Identity and zero trust:** NIST SP 800-207 states that trust should not be inferred from network location or asset ownership; authentication and authorization for users and devices are separate resource-access decisions. ULMS must continuously bind trusted tenant, actor, device, workload and resource context. Source: https://csrc.nist.gov/pubs/sp/800/207/final
- **Tenant isolation:** OWASP's multi-tenant guidance is a security checklist for tenant context, authorization, cache/storage/queue boundaries and cross-tenant access testing. Client-supplied tenant identifiers and job payload tenant labels are not authorization. Source: https://cheatsheetseries.owasp.org/cheatsheets/Multi_Tenant_Security_Cheat_Sheet.html
- **Accessibility:** W3C recommends using the most current WCAG version; WCAG 2.2 includes additional requirements relevant to focus, target size, authentication and accessible interaction. ULMS acceptance must include keyboard, screen reader, zoom/reflow and responsive/PWA testing, not only automated scans. Source: https://www.w3.org/TR/wcag/
- **Observability:** OpenTelemetry is a framework/toolkit for generating, collecting and exporting traces, metrics and logs; it is not itself a telemetry storage/visualization backend. ULMS must own retention, access controls, tenant privacy, alerting and MAD dashboards. Source: https://opentelemetry.io/docs/what-is-opentelemetry/
- **Database correctness:** MongoDB transactions provide multi-document ACID operations where required; Change Streams expose data changes but do not replace an application-level transactional outbox, idempotent consumers, tenant authorization or durable replay. Source: https://www.mongodb.com/docs/manual/core/transactions/ and https://www.mongodb.com/docs/manual/changestreams/

### Whole ecosystem coverage checklist

The capability review covers: platform and tenant lifecycle; identity and privileged security; MAC/MAD; admissions; student information; curriculum and academic administration; timetabling; learning content and course delivery; assessment and examination; grading, moderation and transcripts; credentialing; finance, ledger, fees, payment, refunds and reconciliation; library cataloguing, digital resources and circulation; people/HR and workload; student services; communications; analytics, reporting and search; integration/event infrastructure; developer APIs/SDK/extensions; PWA/offline synchronization and device identity; infrastructure orchestration; observability, backup, disaster recovery and institutional governance.

### New parallel FIN-006 code increment

- Primary PR #1091: https://github.com/developulms/ulms/pull/1091
- Branch: `fix/fin-006-strict-record-enumerability-20261224`; initial PR head `697754ff6fa77ba4e3d128e914fcb594063506cc`.
- The refund policy's `strictRecord` previously checked for own data descriptors and rejected symbols/accessors, but returned the original caller-owned object and accepted non-enumerable allowed properties. Reflection trap exceptions from hostile proxies were not normalized into the policy's fail-closed validation error.
- The new implementation snapshots only own enumerable data properties into a fresh null-prototype record, rejects hidden/accessor/inherited/unsupported fields, and converts reflection failures into a validation rejection. Tests cover a non-enumerable required field and a Proxy whose `ownKeys` trap throws.
- This is a primary-only partial FIN-006 hardening increment. The companion repository has FIN-006 catalogue/data descriptions but the corresponding `services/api/src/finance/refund-policy.ts` implementation path was not found. Do not copy the code into a guessed companion architecture; map its equivalent implementation first. The companion module catalogue and research/parity records must disclose this asymmetry.
- The PR was opened as a draft. At the initial check, no workflow runs/statuses were yet returned for the PR head; no test/CI pass is claimed. Keep FIN-006 In progress.

### Execution discipline

Continue MAC worker/queue/credential work and independent FIN-006, academic, library, offline and analytics slices in parallel where dependencies allow. Preserve stacked PR dependencies. A green check is valid only for the exact current head. Do not merge drafts, deploy production or mark a module complete without the complete module acceptance gates. Catalogue counts remain 91 In progress, 0 Planned, 0 verified complete and 0 production accepted.


### Follow-up exact-head validation — 24 December 2026

- **FIN-006 PR #1091** (`697754ff6fa77ba4e3d128e914fcb594063506cc`): all five exact-head workflows now pass — ULMS CI, CodeQL, API container, dependency review and repository governance. It remains a draft and unmerged; do not mark FIN-006 complete.
- **LIB-003 PR #1092** (`713821b6e5454682095369e03496cb587f0b1efb`): separate parallel hardening branch applies the same fail-closed own-enumerable-data snapshot pattern to circulation policy inputs, with tests for hidden checkout fields and throwing proxy reflection traps. At this checkpoint, repository governance and dependency review passed; ULMS CI, CodeQL and API container checks were still in progress. It remains a draft; no passing result is claimed for the outstanding checks.
- Companion code-path search did not find `services/api/src/finance/refund-policy.ts` or `services/api/src/library/circulation-policy.ts`. Both code increments are therefore recorded as primary-only, not falsely mirrored into guessed paths. The two module catalogues and both frontend module data registers disclose this asymmetry.
- The 91-module catalogue remains 91 In progress, 0 Planned, 0 verified complete and 0 production accepted. FIN-006 and LIB-003 remain In progress.


### LIB-003 exact-head workflow update — 24 December 2026

- PR #1092 remains draft at head `713821b6e5454682095369e03496cb587f0b1efb`. API container, dependency review and repository governance have passed; ULMS CI and CodeQL remain in progress at the latest observation. The module remains In progress.
- PR #1091 FIN-006 remains draft/unmerged with all five exact-head workflows passed. It is not a module completion or production acceptance.


### Final observed validation update — 24 December 2026

- **LIB-003 PR #1092** exact head `713821b6e5454682095369e03496cb587f0b1efb`: all five workflows passed (ULMS CI, CodeQL, API container, dependency review and repository governance). PR remains draft/unmerged; LIB-003 remains In progress.
- **FIN-006 PR #1091** exact head `697754ff6fa77ba4e3d128e914fcb594063506cc`: all five workflows passed. PR remains draft/unmerged; FIN-006 remains In progress.
- **MAC PR #1084** exact head `57a362477004d1db490f05d1cff01662d681d73e`: all five workflows passed. PR remains draft/unmerged in its dependency stack; it has not been merged or promoted to ready-for-review.
- These passing checks validate their individual PR changes only. They do not prove full module acceptance, production readiness, full repository parity or live deployment.


### Superseding workflow result — 24 December 2026

The earlier note that LIB-003 PR #1092 still had CI/CodeQL running is superseded. A subsequent exact-head check confirms all five workflows passed for head `713821b6e5454682095369e03496cb587f0b1efb`: ULMS CI, CodeQL, API container, dependency review and repository governance. PR #1092 remains draft and unmerged; LIB-003 remains In progress.


### COM-001 announcement lifecycle security increment — 24 December 2026

- Primary PR #1093: https://github.com/developulms/ulms/pull/1093. The correct module mapping is **COM-001 — Notice and announcement publishing**. The first PR title/description draft used an incorrect COM-006 label; it was corrected before the final catalogue update.
- The policy now snapshots only plain/null-prototype records with own enumerable data properties, rejects inherited/symbol/unknown/non-enumerable/accessor fields and fails closed when proxy reflection throws. The safe snapshots are used for draft creation, persisted approval, transition context and transition input; denied transition results no longer spread caller-owned objects.
- Regression tests cover hidden properties, accessors without invoking getters, inherited properties and hostile proxy reflection.
- At the latest exact-head check, dependency review and repository governance passed; ULMS CI, CodeQL and API container workflows were still in progress. PR remains draft/unmerged; no test-suite pass or module completion is claimed.
- The companion repository's API source tree currently exposes only an `analytics` directory at `services/api/src`; it has no verified communications policy path. This code change is primary-only. The canonical module catalogue mirror was synchronized from primary after this update; that proves catalogue-file parity only, not source-code parity.


### COM-001 latest workflow observation and queue snapshot — 24 December 2026

- Primary PR #1093 remains draft/unmerged. At the latest exact-head observation, API container, dependency review and repository governance completed successfully; ULMS CI and CodeQL were still in progress. Do not describe the PR as fully green until those exact-head checks complete.
- The current open PR queue is 67/67 drafts in `developulms/ulms` and 7/7 drafts in `helloinnovators4/ulms`. No open PR is currently non-draft, so there is no eligible ready-for-review merge queue. Do not bulk-merge draft stacks.
- Primary and companion canonical module catalogue files were synchronized again after the COM-001 status update. The latest mirror operation completed; verify the blob SHA before asserting parity in a later checkpoint. The companion API source directory has no mapped communications policy path, and the companion module-data file does not currently contain a COM-001 entry; these are documented mapping gaps, not proof of implementation parity.


### Global research source refresh — 24 December 2026

The following official references were rechecked during this checkpoint. They are research inputs for ULMS-owned designs, not dependencies on third-party APIs or hosted platforms.

1. **UCISA/CAUDIT/EDUCAUSE/EUNIS Higher Education Reference Models (HERM):** the model provides whole-institution business and data reference architectures; its capability model links people, process, information and technology. The UCISA page identifies HERM v2.6.1 as the latest listed release and says access to current model files is requested from UCISA. Use the capability approach to audit ULMS coverage; do not copy the proprietary/reference model as an assumed implementation. https://www.ucisa.ac.uk/communities/enterprise-architecture/herm/
2. **Open edX architecture:** its platform combines a core platform with independently deployed applications and React micro-frontends. This supports decomposition and bounded ownership as research lessons; ULMS retains its own React/TypeScript and NestJS/Fastify design. https://docs.openedx.org/en/latest/developers/references/developer_guide/architecture.html and https://docs.openedx.org/projects/edx-platform/en/latest/references/docs/README.html
3. **MongoDB transactions:** multi-document ACID transactions are available across operations and collections, with guarantees conditioned by read/write concerns. Use transactions where business invariants span documents; do not use them as a substitute for idempotency, domain validation or a transactional outbox. https://www.mongodb.com/docs/manual/core/transactions/
4. **MongoDB Change Streams:** available on replica sets and sharded clusters; notifications are emitted after majority-committed changes. They require appropriate changeStream/find privileges. Use for downstream observation/recovery where useful, not as the only business-event delivery mechanism. https://www.mongodb.com/docs/manual/changestreams/
5. **OWASP Multi-Tenant Security Cheat Sheet:** validates server-derived tenant context on tenant-scoped requests, explicit treatment of tenant-aware asynchronous work, tenant-bound credentials and isolation of cross-tenant service identities. https://cheatsheetseries.owasp.org/cheatsheets/Multi_Tenant_Security_Cheat_Sheet.html
6. **OAuth 2.0 Security BCP (RFC 9700, January 2025):** current IETF best-current-practice guidance updates OAuth threat modelling and deprecates insecure modes. Use it to review ULMS authorization-code/PKCE, token audience, refresh-token and client security. https://www.rfc-editor.org/rfc/rfc9700.html
7. **W3C Verifiable Credentials Data Model 2.0:** W3C Recommendation published 15 May 2025; provides issuer/holder/verifier concepts and security considerations. ULMS should own its credential issuance, verification, key custody and status services, with standards-format export only if desired. https://www.w3.org/TR/2025/REC-vc-data-model-2.0-20250515/
8. **OpenTelemetry:** a vendor-neutral framework/toolkit for generating, collecting and exporting traces, metrics and logs; it is not the storage or visualization backend. ULMS must separately govern telemetry storage, retention, tenant privacy and MAD dashboards. https://opentelemetry.io/docs/what-is-opentelemetry/
9. **NIST zero trust:** identity- and resource-centric policy must authenticate and authorize users, services and devices rather than trust network position. https://csrc.nist.gov/pubs/sp/800/207/final and https://www.nist.gov/news-events/news/2023/09/zero-trust-architecture-model-access-control-cloud-native-applications
10. **Accessibility:** WCAG 2.2 is the current W3C recommendation baseline for accessible web and PWA journeys; include manual keyboard, assistive-technology, zoom/reflow and authentication testing. https://www.w3.org/TR/WCAG22/

**Research conclusion:** ULMS's defensible independence is ownership of domain models, service implementations, security enforcement, data, events, developer contracts and operations. External standards may inform terminology or optional import/export adapters; they must not be required for core runtime operation. Respect third-party copyright, licensing and patent terms; do not reproduce protected specification text or diagrams as ULMS-owned assets.


### COM-001 final exact-head workflow result — 24 December 2026

The prior note that ULMS CI and CodeQL were still running is superseded. The latest exact-head run for primary PR #1093 completed all five workflows successfully: ULMS CI, CodeQL, API container, dependency review and repository governance. PR #1093 remains draft and unmerged. COM-001 remains In progress; passing PR workflows do not establish module completion or production acceptance.


### Uganda university-system case studies — expanded research checkpoint, 24 December 2026

The AIMS/ACMIS research is retained as a governance, ownership and operational case study, not as a source to copy implementation code.

**AIMS (Academic Information Management System).** The Auditor General's 2021 Information Systems Audit records that the AIMS programme evolved from Kyambogo's E-Kampus, was contracted through MoICT&NG to Zeenode for public-university deployment, and had disputed source-code/IP ownership. The audit states that the auditors were denied access to the operating system and database management system because the contract did not require independent external audits, limiting their ability to assess those controls. It also documents uncertainty over system ownership and intended functions including admissions, curriculum/programme management, student information, enrolment and registration. Sources: https://www.oag.go.ug/storage/reports/EDU_FIIT_PJCT_2020_21_1656574371.pdf and https://www.oag.go.ug/storage/megareports/AGRPT%40CON2021.pdf

Makerere DICTS publicly reported that the AIMS student portal was switched off by the vendor on 1 September 2021 while DICTS retained restricted access to complete outstanding university-data downloads. This is a concrete continuity/data-portability risk that ULMS must prevent through university-controlled data, tested exports, independent backups and exit procedures. Source: https://dicts.mak.ac.ug/index.php/articles/transitioning-aims-acmis

**ACMIS (Academic Management Information System).** Makerere's 20 December 2021 notice describes ACMIS as locally developed by Makerere DICTS, CoCIS, DICTS-Kyambogo and external participants, adopted through the Vice Chancellors forum and managed by a public-university consortium. This is a useful collaborative governance model; it does not by itself prove every institution's source-code rights, security posture or full migration history. Source: https://news.mak.ac.ug/2021/12/how-to-activate-your-mak-students-portal-acmis/

Makerere's March 2025 digital-transformation update reports ACMIS supporting its 74th and 75th graduation cohorts and describes additional university-developed systems for HR, finance, attendance, records, grants and hospital management. This demonstrates that the institutional digital ecosystem extends beyond a single SIS/LMS. It is an institutional report, not an independent technical audit of ACMIS. Source: https://news.mak.ac.ug/2025/03/vice-chancellor-updates-media-on-digital-transformation-dvcs-search-various-issues/

A 2024 Auditor General report, as summarized by Daily Monitor, reports that Makerere and Kyambogo moved away from AIMS citing limited customization and concerns about information integrity and interoperability. Treat the press summary as secondary evidence and the underlying audit report as the primary source to retrieve and review before turning the claims into requirements. Source: https://www.monitor.co.ug/uganda/news/national/shs37b-e-govt-systems-underused-says-new-ag-report-4942382

**ULMS design consequences:** (1) source-code and IP ownership must be explicit and institutionally governed; (2) tenant institutions own and can export their data without vendor permission; (3) independent backup, restore, continuity and exit drills are mandatory; (4) extension/customization points must be first-class, versioned and safe; (5) integrations must be observable, testable and replaceable; (6) institutional governance and consortium options must coexist with tenant autonomy; (7) audit evidence must include privileged database/infrastructure access and verifiable logs. ULMS must combine the useful whole-university scope and collaborative governance lessons while avoiding vendor-controlled lock-in and unverified assumptions about other systems.


### 91-module frontend data parity reconciliation — 24 December 2026

A row-by-row comparison found eight stale/different module entries between the two `apps/web/src/module-catalog-data.ts` files: PPL-001 through PPL-005, FIN-003, COM-001 and COM-005. The primary dataset was used as the canonical module-status source; COM-005 was corrected to record both merged increments (primary PR #1088 and companion PR #362), and stale PPL-005 wording about pending checks was removed. The complete canonical 91-row frontend module dataset was then mirrored to the companion repository and fetched back. Both files now have identical blob SHA `c76fd07c42d5d187fb8ec2b669820035dad68980`. This verifies 91-module frontend catalogue-data parity only; it does not prove source-code, API, runtime, configuration or deployment parity.


### PPL-002 staff-profile record hardening — 24 December 2026

- Primary PR #1094: https://github.com/developulms/ulms/pull/1094. A new PPL-002 hardening increment replaces returning the caller-owned input with a fresh null-prototype snapshot built from own enumerable data-property descriptors.
- Unsupported/inherited/symbol/non-enumerable/accessor fields are rejected; proxy reflection failures are converted into fail-closed validation errors. Tests cover hidden fields, accessors without invoking getters, a throwing ownKeys proxy and a proxy get trap that must not be invoked.
- PR #1050 (staff-profile API foundation) and PR #1061 (idempotency replay bound to expected version) are merged. PR #1055 was closed/superseded; the current canonical history is PR #1061.
- Latest exact-head PR #1094 workflows: API container, dependency review and repository governance passed; CodeQL and ULMS CI were still in progress. PR remains draft/unmerged. Do not mark PPL-002 complete.
- Companion repository API source has no mapped `people` directory. Its 91-module catalogue and frontend module-data file were updated to mirror the primary PPL-002 status, but no companion source implementation was fabricated. This is documentation parity, not source/runtime parity.


### PPL-001 / PPL-002 follow-on checkpoint — 24 December 2026

- **PPL-001 / PR #1095:** student profile commands are normalized through a strict descriptor-based snapshot; unknown, inherited, symbol, accessor and non-enumerable fields are rejected, hostile proxy reflection fails closed, and raw request bodies are no longer spread before validation. The student identifier is bound to the trusted route parameter or active self-service identity link. At the latest exact-head check, API container, dependency review and governance passed; CodeQL and ULMS CI remained in progress. PR remains draft/unmerged.
- **PPL-002 / PR #1094:** all five exact-head workflows now pass (ULMS CI, CodeQL, API container, dependency review and governance). PR remains draft/unmerged. The PPL-002 canonical history is PR #1050 merged and PR #1061 merged; PR #1055 was superseded/closed.
- **Related hardening queue:** PR #1091 (FIN-006), #1092 (LIB-003) and #1093 (COM-001) each have all five exact-head workflows passed; all three remain draft/unmerged. These are bounded security increments, not module completion.
- Primary open PR queue now reports 69 open / 69 draft; companion reports 7 open / 7 draft. No non-draft open PR is currently eligible for merge. Keep stacked drafts intact until dependency order and review requirements are satisfied.
- Both canonical catalogue files and both frontend module-data files were synchronized and re-fetched; the catalogue/data blob SHA pairs match. This proves these specific documentation/data-file mirrors only, not full source-code, configuration, CI or runtime parity.


### Primary-source AIMS audit findings — strengthened evidence note, 24 December 2026

The Office of the Auditor General of Uganda's FY2020/21 consolidated report contains a dedicated AIMS Information Systems Audit (section 5.2, printed pages 102–104; PDF page around 115). These are historical audit findings from that period, not assertions about the present state of AIMS or a legal determination of disputed ownership.

- **Source-code ownership was contested.** The audit says the framework contract acknowledged supplier/licensor IP rights in services and documentation, while a dispute over AIMS source-code ownership was before court; the report did not determine the case outcome.
- **Operational continuity was vendor-dependent.** The report records a two-week service interruption in December 2020 over a payment dispute and a per-student vendor charge. It also notes the maintenance contract's expiry and additional public expenditure to continue support.
- **Auditability was weak.** The contract lacked a third-party right-to-audit clause; the Auditor General reports being denied access to key system components and therefore unable to assure their adequacy.
- **Source-code escrow governance was deficient.** The audit says there was no evidence that the escrowed source code was kept current through continuous development or that all post-contract changes were copyrighted to the purchaser.
- **Data ownership and privileged control were misaligned.** The report says the universities' data owner was unclear, the vendor had unlimited application access, control of the database/operating-system environment, sole administrator privileges across institutions and the ability to issue user access rights. It separately records management's position that each institution owned its own data/processes, demonstrating the difference between contractual intent and operational control.
- **Exit/data-protection terms were missing.** The report found no clear contract provision governing institutional data return or secure destruction at contract termination.
- **Change governance was weak.** The report says live changes could be implemented without documented authorization from the ministry or institutional management.

Primary source: Office of the Auditor General, Report to Parliament for FY ended 30 June 2021, section 5.2, AIMS Information Systems Audit: https://www.oag.go.ug/storage/megareports/AGRPT%40CON2021.pdf (see PDF pp. 115–117 / printed pp. 102–104).

**ULMS controls derived from these findings:** institutional source/IP ownership must be explicit; all changes must be reviewed, attributable and versioned; institution-level data ownership must be enforced technically; vendors must never hold sole unrestricted production-admin authority; privileged access must be time-bound, least-privileged, independently auditable and revocable; audit access must be contractual and technically supported; escrow or source availability must be continuously verifiable; institutional data export/return/deletion must be contractual, automated and tested; continuity plans must survive payment/vendor disputes; and no service provider may unilaterally suspend access to institutional records.

This strengthens the earlier AIMS-to-ACMIS transition note: Makerere DICTS publicly reported that the AIMS student portal had become inaccessible after vendor disengagement while DICTS had restricted access to complete outstanding university-data downloads. Makerere's ACMIS announcement says the replacement was locally developed by Makerere DICTS/CoCIS, Kyambogo DICTS and external participants and was adopted through the public-university Vice Chancellors forum for consortium management. Those statements evidence the stated development/governance model, not independent proof of source-code rights, security certification or every institution's migration completeness.


### Final PPL-001 exact-head check — 24 December 2026

The earlier note that PR #1095's workflows were still running is superseded. The latest exact-head result is **5/5 passed**: ULMS CI, CodeQL, API container, dependency review and repository governance. PR #1095 remains draft and unmerged; PPL-001 remains In progress and has not been declared complete or production-accepted.


### Full repository tree parity audit and API-layout correction — 24 December 2026

A recursive Git tree comparison was performed against each repository's `main` branch. This corrects the earlier narrower observation that looked only at `services/api/src` in the companion repository.

- **Primary `developulms/ulms`:** 1,196 tracked files; 759 TypeScript/JavaScript source/config code files by extension; 533 files under `services/api`; 307 files under `apps`; 329 files under `docs`.
- **Companion `helloinnovators4/ulms`:** 517 tracked files; 259 TypeScript/JavaScript source/config code files by extension; 176 files under `apps/api` (172 under `apps/api/src`); 283 files under `apps`; 204 under `DOCS`; and only 2 files under `services/api`.
- The companion's actual backend source is primarily `apps/api/src`, not `services/api/src`. Its source directories include academic, admissions, communications, database, security and testing. It contains notification and communication-preference services, but no verified announcement-publication lifecycle policy equivalent to primary `services/api/src/communications/announcement-publication-policy.ts`.
- The companion `apps/api/src` tree does not currently contain a `people`, `finance` or `library` source directory. Consequently, the primary PPL-001/PPL-002, FIN-006 and LIB-003 source increments are not ported to a mapped equivalent in the companion. Do not treat catalogue/data mirroring as code parity.
- Both repositories have matching 91-module catalogue and frontend module-data blobs after the current synchronization. That is a narrow verified parity result only. Overall source, configuration, CI, deployment and runtime parity remain unverified and demonstrably incomplete by the tree inventory.

**Required reconciliation path:** build a file/module crosswalk between primary `services/api` and companion `apps/api`; compare equivalent domain implementations by behavior and tests rather than path names; port changes only when an equivalent bounded context exists; otherwise document a deliberate migration/retirement decision. Do not bulk-copy the primary monorepo into the companion or claim the repositories are equally implemented.


### Companion COM-003 implementation increment — 24 December 2026

- Companion PR #363: https://github.com/helloinnovators4/ulms/pull/363 hardens the existing `apps/api/src/communications/notifications.service.ts` create path using strict descriptor-based input snapshots.
- It rejects inherited, unsupported, symbol, accessor-backed and non-enumerable fields, fails closed on hostile proxy reflection, and uses copied values for authorization, membership, preferences, persistence and outbox writes. Adversarial Jest tests were added.
- The companion notification and preference services are real code in the legacy `apps/api` backend. This is a COM-003 notification input-boundary increment, not a COM-001 announcement publication implementation. It does not complete external channel delivery, retries/receipts, provider adapters or full replica-set/browser acceptance.
- At the first exact-head observation, PR #363 workflow runs had not yet been reported. PR remains draft/unmerged; COM-003 remains In Progress.


### FIN-002 student-ledger input hardening — 24 December 2026

- Primary PR #1096: https://github.com/developulms/ulms/pull/1096. Replaces shallow `Object.keys` input checking with strict own-property descriptor validation and a fresh null-prototype snapshot.
- Rejects inherited, symbol, accessor-backed and non-enumerable properties; avoids invoking getters and fails closed on proxy reflection exceptions. Added tests for all these cases, including a proxy get trap.
- Exact-head workflows were queued at last check (CodeQL, ULMS CI, dependency review, repository governance and API container); validation is pending. PR is draft/unmerged.
- Companion API source has no mapped finance directory. Catalogue and frontend module-data status are mirrored only; no source parity or FIN-002 completion is claimed.
- Remaining production scope includes authenticated account/tenant resolution, durable unique idempotency, transactional posting and audit/outbox, posting-state and one-time reversal enforcement, fee/payment integration, reconciliation and replica-set/browser acceptance.

### LIB-003 circulation evidence hardening — 24 December 2026

- Primary PR #1097: https://github.com/developulms/ulms/pull/1097. The shared circulation record validator now snapshots own enumerable data-property descriptors into a null-prototype object for checkout, renewal, return, lost-item, eligibility, availability, hold and policy evidence.
- It rejects inherited, symbol, accessor-backed and non-enumerable properties, does not invoke caller getters and converts proxy reflection exceptions into fail-closed validation errors. Added adversarial regression tests.
- Exact-head workflows: dependency review and repository governance passed; ULMS CI, CodeQL and API container were still running at last check. PR remains draft/unmerged.
- Companion API source currently has no mapped library directory; its catalogue and frontend module-data entries are mirrored only. No source/runtime parity is claimed.
- Remaining acceptance includes durable copy reservation, unique idempotency, concurrent checkout/return transaction handling, atomic hold queue sequencing, fine assessment, permission enforcement and replica-set/browser tests.

### FIN-002 CI correction — 24 December 2026

The first PR #1096 run failed because the adversarial test block was inadvertently appended to the TypeScript production policy instead of only the .test.cjs file. The job logs pinpointed TypeScript errors (test, entry and assert undefined in production source). The production source was corrected, the test cases remain in the test file, and the branch head advanced to 3a2f299aecc8fbd49f98a7e1197ab16c50eaa28a. All five workflows restarted and were queued at the latest observation. The failure is disclosed rather than overwritten as a pass.


## Global research refresh — cross-cutting architecture, governance and security (24 December 2026)

This refresh adds current primary-source findings to the existing global research crosswalk. These are design references, not permission to import third-party code or make ULMS dependent on another platform's API.

### Whole-university enterprise architecture

UCISA's Higher Education Reference Models (HERM) provide standardized business and data architecture views of higher education institutions and a whole-of-institution perspective. ULMS should use this kind of capability mapping as a completeness check across academic, research, finance, people, facilities, governance, student support and institutional operations; the ULMS domain model and module boundaries remain independently designed. Source: https://www.ucisa.ac.uk/Communities/Enterprise-Architecture/HERM

### Modular learning-platform architecture

Open edX documents a platform with a central platform component supported by independently deployed applications and React micro-frontends, using stable documented interfaces where appropriate. ULMS can learn from bounded services and independently deployable workspaces without reproducing another project's technology stack or adopting its APIs. Source: https://docs.openedx.org/en/latest/developers/references/developer_guide/architecture.html

### Multi-tenant security and identity

OWASP's multi-tenant guidance identifies tenant-context injection, cross-tenant leakage, IDOR, noisy-neighbour risks, tenant-aware asynchronous work and onboarding/offboarding as material threat areas. ULMS should derive tenant context from server-verified identity and membership, enforce tenant scope in every data/cache/storage/queue path, isolate cross-tenant operations behind explicit least-privileged service identities, and audit those operations. Client-supplied tenant identifiers are selectors, never proof of authority. Source: https://cheatsheetseries.owasp.org/cheatsheets/Multi_Tenant_Security_Cheat_Sheet.html

IETF RFC 9700 is the January 2025 OAuth 2.0 Security Best Current Practice. ULMS identity and delegated authorization designs should be threat-modelled against it, including removing deprecated insecure flows and hardening token and redirect handling. Source: https://www.ietf.org/rfc/rfc9700.html

NIST SP 1800-35 (June 2025) provides implementation patterns for zero-trust architectures across on-premises and multi-cloud environments. ULMS should continuously authorize access to resources, not infer trust from network location; apply this to MAC, service identities, deployment agents, devices and institutional administrators. Source: https://pages.nist.gov/zero-trust-architecture/

### Data consistency, eventing and observability

MongoDB documents multi-document ACID transactions for replica sets and sharded clusters, while cautioning that transaction overhead does not replace effective schema design. ULMS should use native MongoDB transactions where multi-document atomicity is necessary, backed by integration tests against a replica set, explicit transaction boundaries and tenant-scoped unique indexes. Source: https://www.mongodb.com/docs/manual/core/transactions/

MongoDB Change Streams provide database change notifications on replica sets and sharded clusters. They can support downstream observation and processing, but must not be mistaken for a durable business-event contract or a replacement for ULMS's transactional outbox, idempotent consumers, replay controls and audit trail. Source: https://www.mongodb.com/docs/manual/changestreams/

OpenTelemetry is a vendor- and tool-neutral framework for generating, collecting and exporting traces, metrics and logs; it is not itself a storage/visualization backend. ULMS should own the telemetry schemas, tenant privacy, retention and MAD experience, while preserving the ability to select or replace backends. Source: https://opentelemetry.io/docs/what-is-opentelemetry/

### Accessibility and portable credentials

WCAG 2.2 is a W3C Recommendation (12 December 2024) and should be the accessibility baseline for responsive web, PWA, administrative consoles and student workflows. Build automated checks and manual keyboard/screen-reader acceptance into each module rather than postponing accessibility to a final audit. Source: https://www.w3.org/TR/WCAG22/

W3C Verifiable Credentials Data Model v2.0 is a Recommendation (15 May 2025), describing issuer/holder/verifier roles and tamper-evident credential claims. ULMS should build its own credential issuance, key management, status/revocation, presentation and verification services; compatibility formats can be optional edge adapters. Source: https://www.w3.org/TR/vc-data-model/

1EdTech Open Badges 3.0's June 29, 2026 final release aligns achievement/skill claims with the VC Data Model v2.0. Treat it as a portability benchmark only. Before implementing any compatibility profile, review the applicable specification distribution, patent/IP notices and licensing; do not copy specification text, diagrams or reference implementation code into ULMS. Sources: https://www.imsglobal.org/spec/ob/v3p0 and https://www.1edtech.org/standards/open-badges

### Uganda AIMS/ACMIS governance evidence

The Office of the Auditor General's 2021 report records AIMS concerns around unclear system/data ownership, software source-code escrow not being kept current and the lack of adequate contractual audit provisions. Makerere DICTS publicly recorded the vendor disabling the AIMS student portal in September 2021 while the university retained restricted access to complete outstanding data downloads. These sources reinforce the requirement for institution-owned data, continuous source-code escrow/version custody, independent audit rights, tested export/restore, contractual exit assistance and continuity that cannot be disabled by a vendor dispute. Sources: https://www.oag.go.ug/storage/megareports/AGRPT%40CON2021.pdf and https://dicts.mak.ac.ug/index.php/articles/transitioning-aims-acmis

**Architecture decisions carried into ULMS:** own the core; use standards as non-binding research/optional adapters; establish whole-university capability traceability; enforce server-derived tenant identity; design explicit and auditable cross-tenant system identities; make financial and academic records immutable/auditable; use transactions plus outbox and idempotency; provide backend-neutral telemetry; build WCAG 2.2 into delivery; and guarantee university data portability, backup/restore and vendor-independent continuity.


### FIN-002 final exact-head workflow result — 24 December 2026

The current PR #1096 head is `3a2f299aecc8fbd49f98a7e1197ab16c50eaa28a`. All five workflows have now completed successfully: ULMS CI, CodeQL, API container, dependency review and repository governance. The PR remains draft and unmerged. The code increment is a pure policy-boundary hardening slice; it does not deliver durable transactional financial posting or full FIN-002 acceptance.


## 10. Verified implementation delta — 24 December 2026, later checkpoint

The canonical mainline catalogue remains **91 In Progress / 0 Planned / 0 fully implemented and verified**. The following later pull-request evidence expands the implementation inventory but does not change module acceptance status:

- **OFF-002 — PR #724**, exact head `bfcf6181649d821fd37f0ba0532307c6b0fe8668`: push-triggered ULMS CI, CodeQL and repository governance passed. The branch adds tenant/verified-subject/store-partitioned IndexedDB, explicit allowlisted non-sensitive stores, bounded TTL and payload/resource limits, strict descriptor-based snapshots, transactional local CRUD and scoped cleanup. Still outstanding: opt-in domain adapters, logout/tenant-switch cleanup, browser quota/upgrade/recovery acceptance, online revalidation and synchronization integration. Browser-local partitioning is not server authorization or encryption.
- **OPS-001 — PR #721**, exact head `a07a9379ca8197271ae7c7177cb15ac4c0576a3e`: push-triggered ULMS CI, CodeQL and repository governance passed according to the updated PR record. Implemented policy slice binds tenant from trusted server context, validates stable idempotency/job identifiers, bounds JSON payloads and retry policy, and includes resource-exhaustion tests. Still outstanding: durable MongoDB persistence, queue/lease/heartbeat/ack lifecycle, worker runtime, trusted context rehydration, handler authorization, transactional outbox scheduling, replica-set concurrency/crash tests and MAD observability.
- **PPL-003 — PR #1099**: responsibility-assignment command snapshot hardening is present as a draft. It rejects hostile descriptors/proxies and mutation after validation; no claim of persistence, overlap protection, approval, audit/outbox or end-to-end acceptance.
- **REC-005 — PR #1098**: transcript input snapshot hardening is present as a draft. It does not implement transcript persistence, issuer signing, revocation/reissue, official rendering or browser/replica-set acceptance.
- **FIN-002 / LIB-003 / COM-001 / PPL-001 / PPL-002**: PRs #1096, #1097, #1093, #1095 and #1094 represent strict input/record hardening increments. PR #1096's five exact-head workflows passed; other PR check states must be read from their exact current heads before describing as passed.

These PRs remain separate, mostly draft branches and must be checked for base ancestry, dependency stacks, mergeability and current exact-head CI before merge. A passing policy test does not establish a durable service or whole-module completion.

## 11. Research updates and interpretation

Current official research pages checked on 24 December 2026:
- 1EdTech standards catalogue: https://standards.1edtech.org/ and https://www.1edtech.org/specifications. Edu-API v1.0 is listed Final; LTI Core v1.3.0 is Final; QTI 3.0.1 is Final; the portal separately lists standards and conformance/certification material. ULMS may implement its own domain and protocol capabilities and offer optional compatibility; do not claim certification without completing the relevant process.
- Open Badges v3.0 final release and implementation guide: https://www.imsglobal.org/spec/ob/v3p0 and https://www.imsglobal.org/spec/ob/v3p0/impl/. The guide documents alignment with Verifiable Credentials Data Model v2.0; review IPR and distribution notices before implementation.
- OWASP ASVS 5.0.0: https://asvs.owasp.org/ — stable security verification catalogue, useful as test requirements rather than a compliance claim.
- WCAG 2.2 W3C Recommendation: https://www.w3.org/TR/WCAG22/. W3C's accessibility overview notes ISO/IEC 40500:2025 adoption and the 2026 EN 301 549 relationship: https://www.w3.org/WAI/standards-guidelines/wcag/.
- Moodle's plugin architecture: https://docs.moodle.org/dev/Moodle_architecture; Open edX's independently deployed applications and stable documented service interfaces: https://docs.openedx.org/en/latest/developers/references/developer_guide/architecture.html. Treat these as extensibility patterns, not source to copy blindly.

**Research principle:** ULMS's internal domain model, workflow engines, event infrastructure, identity/authorization, credential system, analytics, device services and administration control plane remain first-party. Standards and external products are study references and optional edge compatibility targets. Evaluate license, IPR, data-protection, security and certification terms independently for each implementation.


### Additional authoritative research references checked — 24 December 2026

- NIST SP 800-207, Zero Trust Architecture: https://csrc.nist.gov/pubs/sp/800/207/final. Apply resource-centric, continuously evaluated trust to human and non-human identities, devices, services and workloads; network location alone must never authorize access.
- IETF RFC 9700, OAuth 2.0 Security Best Current Practice (January 2025): https://datatracker.ietf.org/doc/html/rfc9700/. Review current threat mitigations and deprecated insecure modes against ULMS OIDC/OAuth session and token flows.
- European Commission GDPR principles: https://commission.europa.eu/law/law-topic/data-protection/information-business-and-organisations/principles-gdpr_en. Translate purpose limitation, data minimisation, accuracy, storage limitation, integrity/confidentiality and accountability into tenant-level policy, data lifecycle and auditable workflows; this is not a legal compliance determination.
- MongoDB transactions: https://www.mongodb.com/docs/manual/core/transactions/ and replication/change streams: https://www.mongodb.com/docs/manual/replication/. Replica-set integration tests must validate actual transaction and failover behavior. Change streams are useful for reacting to committed database changes but do not replace the ULMS transactional outbox/inbox contract.
- Erasmus Without Paper process: https://erasmus-plus.ec.europa.eu/nl/european-student-card-initiative/ewp/how-it-works. Research mobility agreement, nomination, learning-agreement, arrival/departure and transcript workflows as domain capabilities; ULMS should own mobility records and only use an optional edge adapter for network exchange.


## 12. Repository state reconciliation — latest 24 December checkpoint

Primary repository main commit at inspection: `637022ba51b5daeda7af2dc32e3f5b12b8db89c9`. The canonical module catalogue at this mainline revision still states 91 unique modules, 91 In Progress, 0 Planned and 0 fully implemented/verified. This is a programme tracking classification, not a claim that every module has a complete implementation. The 16 workstreams remain the governing programme decomposition.

### Exact open-PR state observed

- **#1101 (this research audit)**: draft, head `f0b23bfa668f1791e8de7a787979143179072963`, base mainline `637022ba51b5daeda7af2dc32e3f5b12b8db89c9`; governance and dependency review succeeded, while ULMS CI and CodeQL were still running at the last inspection. Do not merge until both finish successfully and exact-head checks are re-read.
- **#1102 (catalogue/frontend traceability)**: draft, head `c538931a1acad7ab3cb4d85445014874fedd4232`, same mainline base; governance and dependency review succeeded, CodeQL succeeded, ULMS CI was still running. Re-read exact-head status before merge.
- **#724 (OFF-002)**: draft and reported `mergeable_state=dirty` / `mergeable=false` at inspection, despite earlier push-triggered CI/CodeQL/governance successes. Its branch base is behind current mainline. Do not merge; reconcile/rebase dependency ancestry and rerun checks first.
- **#721 (OPS-001)**: draft, `mergeable_state=clean` at inspection. It remains a policy/contract slice; durable job storage and runtime are still missing. Exact-head push checks previously passed, but pull-request checks and current mergeability must be revalidated before any merge.
- **#1091–#1099**: draft partial hardening changes with distinct base SHAs. Treat each as a dependency stack until ancestry and exact-head checks prove it is independently mergeable. Avoid merging overlapping or superseded variants blindly; notably #1091/#1096 overlap FIN-006/FIN-002 concerns and #1092/#1097 overlap LIB-003 concerns, and need file-level reconciliation.

### Companion repository parity boundary

The original `helloinnovators4/ulms` has its own open PR stream (#363–#371) and a different backend source layout. Its API source tree is not a path-for-path mirror of the primary repository. Cross-repository parity therefore means equivalent domain capability, contracts, tests, security guarantees and documentation—not blindly copying files or asserting equal implementation. The companion research PR #371 is still draft; do not claim parity complete or merge without checking its current head, checks and target branch.

### Immediate autonomous queue

1. Reconcile all stacked PR bases, dependency ordering and overlapping diffs before merge.
2. Rebase the OFF-002 branch onto current main, preserve all tests, rerun browser-related and security checks, then integrate only when mergeable.
3. Extend OPS-001 from validated envelope policy into durable MongoDB job records, lease/heartbeat/ack/retry/dead-letter lifecycle and crash/concurrency tests.
4. Continue tenant-context propagation and negative cross-tenant tests through API, workers, integrations and data access.
5. For each partial domain slice, connect policy to authorized API, persistence, audit/outbox and frontend workflow before claiming operational completion.
6. Keep both repository catalogues and frontend module traceability aligned; compare semantics and test coverage rather than file names.

This checkpoint records observed GitHub metadata at inspection time only. PR states and workflow conclusions are mutable and must be re-fetched immediately before merging.


### 13. Further official standards and security-source findings

The current 1EdTech standards portal groups its ecosystem into integration (Edu-API, LTI, OneRoster), digital credentials (CLR, Open Badges), competencies (CASE), content/assessment (Common Cartridge, QTI) and learning analytics (Caliper): https://standards.1edtech.org/. Its specifications page states that documents are free to download/use, but conformance claims require 1EdTech membership and completion of the applicable certification process: https://www.1edtech.org/specifications. Therefore ULMS must not claim 1EdTech certification merely because it implements compatible data models or protocols. LTI describes secure tool launch and exchange; QTI covers assessment item/test/result exchange; CLR/Open Badges support portable achievements and credentials. See https://www.1edtech.org/standards/lti, https://www.imsglobal.org/spec/qti/v3p0/impl and https://www.imsglobal.org/spec/ob/v3p0.

Security and platform design sources rechecked: OWASP ASVS 5.0 is a requirements catalogue for web applications/services (https://github.com/OWASP/ASVS/); NIST's 2025 SP 1800-35 implementation guide provides 19 example Zero Trust implementations (https://pages.nist.gov/zero-trust-architecture/); MongoDB documents replica-set transactions, replication and change streams (https://www.mongodb.com/docs/manual/core/transactions/, https://www.mongodb.com/docs/manual/replication/, https://www.mongodb.com/docs/manual/changestreams/). Use these as design/test baselines, not compliance certifications or substitutes for ULMS-specific threat modelling and failure testing.


## 14. OPS-001 input-boundary hardening increment — 24 December

A new primary-repository code PR was opened: https://github.com/developulms/ulms/pull/1103. It hardens `services/api/src/system-workers/job-execution.policy.ts` by inspecting own property descriptors rather than using `Object.entries` or array iteration on untrusted payload objects. Accessor properties, symbol keys, non-enumerable properties, sparse arrays, custom array properties and non-standard array prototypes are rejected before serialization. Regression tests assert that getters are not invoked. Exact head: `cf3e54c84ffa257f16f219804c4f697b677fa3df`.

At the last workflow inspection, repository governance and dependency review had succeeded; ULMS CI, CodeQL and API container image workflows were still in progress. No test result or merge is claimed until these complete on this exact head. This is a security-hardening increment to OPS-001, not durable job queue completion.

### Updated cross-repository runtime boundary

The original repository tree currently contains tenant-scoped outbox writers (including admissions and notifications) and the existing parity audit, but no standalone worker runtime files matching the primary repository's system-worker/outbox dispatcher entry points. The primary repository has a standalone privileged outbox worker, but it is not automatically compatible with the original repository's `tenant_outbox_events` event schema. This remains an explicit parity gap and must be closed through a versioned event contract and a separately secured original-repository worker implementation.


### 15. OPS-001 payload hardening merged — 24 December

PR #1103 was marked ready after all five exact-head workflows completed successfully (ULMS CI, CodeQL, dependency review, repository governance and API container image). GitHub reported the PR clean and mergeable. It was squash-merged with expected head `cf3e54c84ffa257f16f219804c4f697b677fa3df`; merge commit and new primary mainline head: `59b565411bf7b24eacafed423b4810f16255a6c4`. The merged source was fetched from main and the descriptor-based validation was confirmed present. This closes only the unsafe job-payload object-descriptor boundary; OPS-001 remains in progress pending durable job runtime and full acceptance.


### PPL-001 student profile command boundary — 24 December

Primary-repository PR #1104 adds descriptor-based safe snapshots for student profile commands. It rejects accessor properties, symbols, hidden and unknown fields, arrays/non-plain objects, and failed proxy reflection; it also makes the student route parameter the trusted identity source and applies the same boundary to self-service updates after resolving the active tenant identity link. Three source/test files changed. Exact head `e1a0bb32029447674abb0161650bec22dacdaa01`; five required workflows were queued at the audit checkpoint. This is a draft/unmerged partial PPL-001 hardening change; no test pass is claimed yet.


### Late checkpoint correction — 24 December 2026

The following newer exact-head results supersede pending statements in earlier sections of this audit:

- PPL-001 PR #1104 merged after five exact-head workflows passed. It provides descriptor-based student profile command snapshots and trusted route identity enforcement. It remains a partial hardening increment, not full module acceptance.
- OPS-001 PR #1110 merged after five exact-head workflows passed, extending descriptor-safe snapshots to the outer job envelope and retry policy.
- OPS-001 PR #1114 merged after five exact-head workflows passed, hardening privileged worker identity permission snapshots against hostile proxies and getter access.
- OPS-001 PR #1115 merged after five exact-head workflows passed. Generic outbox dispatch now requires outbox.dispatch and audit.write; agent.execute is checked only for agent.message.received.
- OFF-002 PR #1112 merged after four exact-head workflows passed, hardening payload, stored-entry and trusted-scope snapshots. It does not complete browser acceptance, canonical adapter reconciliation or OFF-003 synchronization.
- OPS-001 remains incomplete: durable MongoDB job persistence, lease/heartbeat/ack lifecycle, scheduling, retry/dead-letter handling, trusted context rehydration, handler authorization and replica-set crash/concurrency acceptance are still outstanding.
- Catalogue: PR #1118 is the current-mainline catalogue refresh, superseding #1116 after the #1115 merge. It remains open/draft pending its own checks.
- Programme status: 91 module rows, all 91 In progress, zero verified complete. No production deployment or whole-module acceptance is claimed.

The primary repository mainline at this correction checkpoint is 67cef8a2d84bcf747e9972d9d78bc8e1949906bf; original repository mainline remains 0ae7f45e1af677971f67b368e6599e047244dbdf. They remain separate code histories with unresolved capability parity.


### Parallel module hardening checkpoint — 24 December 2026

New exact-head merges since the previous checkpoint:

- **PPL-002 PR #1120** merged after all five exact-head workflows passed: staff profile command records are detached descriptor-based snapshots; accessor, hidden, symbol and unknown fields are rejected; hostile proxy reflection fails closed. Remaining staff approval/employment lifecycle, permission provisioning, directory/identity lifecycle and cross-tenant/browser/privacy acceptance remain open.
- **PPL-003 PR #1121** merged after all five exact-head workflows passed: responsibility assignment records and bounded arrays are snapshotted without invoking getters and hostile proxy reflection fails closed. Remaining trusted tenant binding, reference validation, transactional overlap protection, authenticated APIs, approvals, audit/outbox and Faculty workspace acceptance remain open.
- **REC-005 PR #1122** merged after all five exact-head workflows passed: transcript input and record snapshots are detached, bounded and descriptor-validated; sparse/decorated/accessor arrays and hostile proxy reflection are rejected. Transactional transcript storage, issuer authorization/signing, revocation/reissue, rendering and registrar/student workspaces remain open.
- **LIB-003 PR #1123** merged after all five exact-head workflows passed: circulation command, eligibility, availability, holds and policy evidence use descriptor-safe snapshots and fail closed on hostile reflection. Durable atomic copy reservations, holds, authorization, fines integration and replica-set/browser acceptance remain open.
- **FIN-002 PR #1124** merged after all five exact-head workflows passed: student ledger input is detached and rejects inherited, symbol, accessor, hidden and unknown fields. Durable transactional posting, database idempotency, authenticated APIs, payment integration, audit/outbox and replica-set/browser acceptance remain open.
- **Catalogue:** PR #1126 refreshes Markdown and frontend evidence for these merged increments; it remains open pending checks.
- **Programme status:** 91 module rows, all In progress, 0 verified complete. These merges are partial hardening increments, not full module completion.

The primary repository mainline at this checkpoint is `14898a23c03a5242064845b6f1735b5f90d33b42`; original repository mainline is `c7bc393b5ad642b0b47deb432ab734452f745a59`. Separate repository histories remain; no full source parity is claimed.


### Global research refresh and parallel implementation checkpoint — 24 December 2026

#### Additional global research reviewed

The following official technical sources were rechecked and translated into ULMS-owned engineering decisions:

- **Moodle:** its documented core-plus-plugin architecture reinforces upgrade-safe extension boundaries. ULMS should use a governed native extension model rather than patching core modules: https://docs.moodle.org/dev/Moodle_architecture
- **Open edX:** its documented modular monolith, independently deployable applications and React micro-frontends demonstrate a way to separate high-change learning capabilities without forcing every domain into a distributed service: https://docs.openedx.org/en/latest/developers/references/developer_guide/architecture.html
- **Frappe Education / OpenEduCat:** useful comparative coverage for admissions, student/teacher administration, fees, timetables, attendance, library and wider university operations: https://github.com/frappe/education and https://openeducat.org/solutions/erp-for-universities/
- **MongoDB:** tenant architecture must be selected by scale, isolation and operational requirements; MongoDB documents shared-collection and database-per-tenant trade-offs and explicitly warns against one collection per tenant. Use multi-document ACID transactions for cross-document invariants, not indiscriminately for every operation: https://www.mongodb.com/docs/atlas/build-multi-tenant-arch/ and https://www.mongodb.com/docs/manual/core/transactions/
- **OWASP ASVS 5.0:** use its application-security verification requirements as a traceable engineering test baseline, not as a claim of certification: https://asvs.owasp.org/
- **NIST Zero Trust:** continuously verify users, workloads, devices and service-to-service requests; do not treat network location or a previously authenticated session as blanket trust: https://csrc.nist.gov/glossary/term/zero_trust_architecture
- **W3C WCAG 2.2:** use WCAG 2.2 AA as the cross-workspace accessibility target, with automated and manual acceptance; WCAG 2.2 is ISO/IEC 40500:2025: https://www.w3.org/WAI/standards-guidelines/wcag/

These sources inform requirements and tests only. ULMS retains its own canonical domain models, engines, data, policy, keys, workflows and runtime. Optional interoperability adapters remain replaceable and non-essential to native operation.

#### New exact-head implementation evidence

The following development-repository changes merged after all five exact-head workflows passed:

- **PPL-002 — PR #1120:** descriptor-safe staff-profile command snapshots; rejects accessors, hidden/symbol/unknown fields and hostile proxy reflection. Staff approval, employment lifecycle, permission provisioning and full cross-tenant/browser acceptance remain open.
- **PPL-003 — PR #1121:** detached descriptor-safe responsibility assignment and array snapshots; hostile reflection fails closed. Tenant binding, reference validation, transactional overlap protection, APIs, approvals, audit/outbox and workspace acceptance remain open.
- **REC-005 — PR #1122:** safe detached transcript input/record snapshots and bounded arrays. Transactional transcript persistence, issuer authorization/signing, revocation/reissue, rendering and registrar/student workspaces remain open.
- **LIB-003 — PR #1123:** descriptor-safe circulation commands, eligibility, availability, holds and policy evidence. Durable atomic reservations, hold queues, authorization, fines integration and replica-set/browser acceptance remain open.
- **FIN-002 — PR #1124:** strict descriptor validation and immutable ledger input snapshots. Durable transactional posting, database idempotency, authenticated APIs, payment integration and audit/outbox acceptance remain open.

#### Current parallel work and validation boundary

- **LRN-003 — PR #1131:** merged after all six exact-head workflows passed. It adds descriptor-based snapshots for learning-activity creation and completion inputs, rejects accessors/hidden/symbol/unknown properties and hostile reflection, clones Date inputs and adds regression tests. Merge commit: b5cd1b76daef7f771c4a8cd45c0fc7db7b9752c7. This is a policy-boundary hardening increment, not full module acceptance.
- **LRN-003 — recovered-repository PR #377:** a matching native policy foundation and Jest regression suite are now open as a draft. Exact-head validation is pending; do not claim parity or merge until all required checks pass.
- **OFF-002 — PR #724** and **OPS-001 — PR #721** remain separate draft implementation streams; their remaining persistence, synchronization/worker lifecycle and end-to-end acceptance gates must not be hidden by policy-only hardening.
- **COM-001 — PR #1128** remains a draft strict-input hardening increment.
- **Catalogue/research refreshes — PRs #1126 and #1127** remain draft documentation changes. The five checks observed on #1126 passed, but draft state is not treated as merge authorization.

#### Live scope and repository parity

The canonical catalogue still has **91 unique modules: 91 In Progress, 0 Planned, 0 whole modules verified complete**. All changes above are partial increments. No production deployment or whole-module acceptance is claimed.

At this checkpoint, development-repository main is 14898a23c03a5242064845b6f1735b5f90d33b42; original-repository main is c7bc393b5ad642b0b47deb432ab734452f745a59. Keep implementation evidence repository-specific. The two codebases have different layouts and histories; parity means equivalent capability, contracts, tenant/security guarantees, tests and documentation—not path equality or wholesale copying.

 
### Post-merge correction — 24 December 2026

- **LRN-003 parity:** recovered-repository PR #377 merged after the exact-head ULMS CI, TypeScript typecheck, Jest suite, production build, CodeQL, dependency audit, repository governance and MongoDB replica-set workflows passed. It adds the matching native learning-activity policy foundation, safe descriptor snapshots and regression tests. Merge commit: 3a885905c4e9866647bbfb90e158b86319431ae4. This creates policy-boundary parity only; neither repository has completed LRN-003.
- **Production dependency security update:** development-repository PR #1130 merged after all five exact-head workflows passed. It updates NestJS common/core/platform-fastify to 11.2.14, Fastify to 5.12.10 (including the upstream security release), and the MongoDB Node.js driver to 7.10.1. Merge commit: e52aa0542b36205f885a71e73730d8f8fcad2183.
- **Remaining dependency maintenance:** development-repository PR #1129's exact-head checks had passed before PR #1130 merged, but the branch then became dirty due to the shared lockfile. A Dependabot recreate request was issued to regenerate its React types and Nest testing updates against current main. No merge is claimed for #1129.
- **Programme status:** still 91 unique modules, all In Progress, zero verified complete. The new LRN-003 policy slices and dependency update do not change whole-module acceptance status.
- **Current mainline heads:** development repository bb489227c49c5d395bade9bf29a939505397154e; recovered repository 3a885905c4e9866647bbfb90e158b86319431ae4. These repositories remain separate code histories and must be reconciled by semantic capability and test evidence.
