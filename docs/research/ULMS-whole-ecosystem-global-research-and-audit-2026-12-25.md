# ULMS whole-ecosystem global research and autonomous execution audit — 2026-12-25

**Scope:** 91 atomic modules, 16 workstreams, two independently governed repositories.
**Primary delivery:** `developulms/ulms`.
**Recovered companion:** `helloinnovators4/ulms`.
**Audit type:** source/documentation/repository metadata review plus current standards research. This is not a production, legal-compliance, certification or whole-module acceptance audit.

## 1. Executive findings

- The primary README describes a React/TypeScript/Vite/Tailwind web/PWA foundation; NestJS/Fastify API; MongoDB-native persistence; tenant/security foundations; partial academic, learning, finance, library, communications, people, analytics, MAC/MAD, offline and developer-platform work.
- The primary's authoritative `docs/modules/catalog.md` checkpoint dated 2026-12-25 says 91 modules: 91 In Progress, 0 Planned, 0 fully implemented and verified. This supersedes the older README summary dated 2026-12-22 (12 In Progress / 79 Planned), which is stale relative to the live catalogue. Status labels are not proof of implementation; 0 modules are accepted as complete.
- A large number of capabilities are partial vertical slices, policies, contracts, interfaces or test foundations. No module is promoted to complete merely because it has a route, screen, policy or green CI.
- The companion retains different source layout, API/security/Gradebook/replica-set acceptance history and package/toolchain. Its current catalogue independently reports 91 In Progress / 0 Planned / 0 fully implemented and verified. This supersedes the older 75/16 snapshot in prior audit notes. Do not overwrite or blindly mirror either repository.
- Both repositories were visible through their respective connected GitHub accounts with admin/maintain/push permissions at this audit. Permission is not evidence of parity.
- The two package manifests are materially different: primary uses pnpm 10.17.1 and Node >=22; companion uses pnpm 9.15.0 and Node >=20.19. Keep each lockfile, workspace, scripts and CI model coherent.

## 2. Global research and design implications

### Higher-education and learning interoperability
- [1EdTech Edu-API v1.0](https://standards.1edtech.org/edu-api/specifications/standards/v1p0/) models persons, organisations, academic sessions, course offerings and enrolments for higher-education system exchange. ULMS should keep its own canonical domain model and implement Edu-API only as an optional edge adapter.
- [1EdTech standards portal](https://standards.1edtech.org/) provides research inputs for LTI, QTI, CASE, Caliper, Common Cartridge, Open Badges and CLR. These are optional compatibility targets, not mandatory ULMS runtime dependencies.
- [QTI 3.0 implementation guide](https://www.imsglobal.org/spec/qti/v3p0/impl/) informs accessible assessment-item/test interchange. ULMS must own assessment authoring, delivery, scoring, moderation and result lifecycle.
- [UCISA HERM](https://www.ucisa.ac.uk/Communities/Enterprise-Architecture/HERM) and [EDUCAUSE higher-education reference models](https://library.educause.edu/resources/2021/9/the-higher-education-reference-models) inform institutional capability decomposition, not product outsourcing.

### Security, tenancy and identity
- [MongoDB multi-tenant architecture guidance](https://www.mongodb.com/docs/atlas/build-multi-tenant-arch/) highlights that tenancy model choice depends on scale, isolation and data variability. ULMS acceptance must test tenant context end-to-end across HTTP, workers, events, caches, search, files, analytics and exports.
- [MongoDB ACID transactions](https://www.mongodb.com/docs/manual/core/transactions/) support multi-document atomicity on replica sets and sharded clusters. Use transactions where business invariants span documents; pair domain writes with transactional outbox and idempotent consumers.
- [OAuth 2.0 Security BCP RFC 9700](https://www.rfc-editor.org/rfc/rfc9700.html) informs secure OAuth deployments. Production identity still requires issuer/client configuration, token/session lifecycle, MFA/step-up, revocation and route-level authorization acceptance.
- [OWASP ASVS 5.0](https://github.com/OWASP/ASVS) provides a versioned, testable catalogue of application-security verification requirements; map applicable controls to API, web, identity, authorization, session, data protection and operational tests rather than claiming certification.
- [OWASP Multi-Tenant Security Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Multi_Tenant_Security_Cheat_Sheet.html) explicitly covers tenant-context injection, asynchronous work, cache/storage boundaries, noisy-neighbour controls, tenant onboarding/offboarding and audit gaps. Treat queue consumers, retry/dead-letter paths and scheduled jobs as first-class tenant boundaries.
- [OAuth 2.0 Security BCP RFC 9700](https://www.rfc-editor.org/rfc/rfc9700.html) is the IETF Best Current Practice published January 2025; use it as the OAuth security baseline alongside OIDC Core, PKCE, issuer/audience validation and current membership checks.
- [OpenTelemetry](https://opentelemetry.io/docs/what-is-opentelemetry/) provides vendor-neutral instrumentation and collection/export of traces, metrics and logs; it is not itself a storage/visualization backend. Keep MAD telemetry portable and preserve tenant/privacy boundaries in attributes and exports.
- [WCAG 2.2](https://www.w3.org/TR/WCAG22/) became ISO/IEC 40500:2025 in October 2025; use WCAG 2.2 AA as the engineering target, with manual keyboard, screen-reader and real-browser acceptance beyond automated scans.

- [OWASP multi-tenant security guidance](https://cheatsheetseries.owasp.org/cheatsheets/Multi_Tenant_Security_Cheat_Sheet.html) informs tenant boundary threat modelling and negative tests.

### Privacy, accessibility, AI and operations
- [GDPR principles](https://commission.europa.eu/law/law-topic/data-protection/information-business-and-organisations/principles-gdpr_en) require purpose limitation, minimisation, accuracy, retention and accountability to be designed into data lifecycle and exports.
- [WCAG 2.2](https://www.w3.org/TR/WCAG22/) is the accessibility baseline for all role workspaces, workflows, forms, tables, dialogs and offline states; automated checks must be supplemented by keyboard and assistive-technology testing.
- [EU AI Act education guidance](https://ai-act-service-desk.ec.europa.eu/en/education-and-vocational-training) and [Annex III](https://ai-act-service-desk.ec.europa.eu/en/ai-act/annex-3) inform intended-purpose classification and human oversight for potentially high-risk education uses. Do not claim legal compliance from a checklist.
- [OpenTelemetry](https://opentelemetry.io/docs/what-is-opentelemetry/) informs traces, metrics and logs. MAD needs authoritative, tenant-safe telemetry, SLI/SLO evaluation, alert lifecycle and operational history—not fabricated counters.
- [NISO NCIP](https://www.niso.org/standards-committees/ncip), [NISO SIP](https://www.niso.org/standards-committees/sip) and [ISO 28560](https://www.iso.org/standard/85148.html) inform optional library circulation/RFID interoperability.
- Comparative engineering references: [Moodle architecture](https://docs.moodle.org/dev/Moodle_architecture), [Open edX architecture](https://docs.openedx.org/en/latest/developers/concepts/platform_overview.html), and [Sakai](https://github.com/sakaiproject/sakai). Reuse only after licence/IP review.

**Binding ULMS ownership rule:** core academic, learning, assessment, finance, library, identity, analytics, credentials, communications, integration, offline/device and governance capabilities remain first-party ULMS technology. Optional adapters must be replaceable and disabling all adapters must not disable native ULMS workflows.

## 3. Sixteen-workstream research and delivery map

| # | Workstream | Required native capability / acceptance focus |
|---|---|---|
| 01 | Platform and tenant foundations | Immutable tenant authority, provisioning lifecycle, configuration/policy registry, isolation tests |
| 02 | Identity and access | Native account/session lifecycle, OIDC integration, MFA, RBAC/ABAC, privileged access, audit |
| 03 | Master Admin Console (MAC) | Tenant/config/security/integration/deployment control plane, approvals, secret references, audit |
| 04 | Master Admin Dashboard (MAD) | Authoritative health, tenant activity, SLI/SLO, capacity, finance metrics, alerts |
| 05 | Admissions | Intake, application, eligibility, human review, offer, student provisioning and audit |
| 06 | Academic administration | Organisation, terms, curriculum, courses, offerings, enrolment, timetable and dependencies |
| 07 | Gradebook and records | Grading, moderation, immutable snapshots, release/revocation, transcripts and progression |
| 08 | Learning and assessment | Course space, content, activities, assignments, assessment runtime, feedback and telemetry |
| 09 | Finance and payments | Fees, invoices, balanced ledger, settlement, receipts, refunds, reversals, reconciliation |
| 10 | Library services | Catalogue, holdings, digital entitlements, circulation, holds, fines and licensing |
| 11 | Student services | Student lifecycle, advising, cases, support, documents, retention and privacy rights |
| 12 | Staff and faculty | Profiles, appointments, assignments, availability, workload and approval lifecycle |
| 13 | Communications | Announcements, audience authorization, templates, preferences, delivery, retries and receipts |
| 14 | Reporting and analytics | Governed events, metric lineage, privacy-safe queries, search and secure export artifacts |
| 15 | PWA and offline | Install/update, protected local persistence, durable sync, conflict resolution and revocation |
| 16 | Device SDK and integrations | Device trust, developer APIs, extension lifecycle, webhooks, provider adapters and orchestration |

## 4. What is implemented — evidence-based classification

### Present foundations / partial slices documented on primary
- **Frontend:** React/TypeScript/Vite/Tailwind shell, role navigation/workspaces, 91-module explorer, responsive/accessibility foundations, contract tests, MAC/MAD and PWA/device interface foundations.
- **Backend:** NestJS/Fastify API, OpenAPI, tenant-aware request context; academic hierarchy/calendar/curriculum/course/offering; admissions/enrolment; assessment/Gradebook/results slices.
- **Identity/security:** OIDC/PKCE/token validation foundations, tenant membership and authorization boundaries, RBAC/ABAC, privileged step-up/grants and audit components. Production IdP rollout and complete route/policy coverage remain gates.
- **MongoDB:** official driver foundation, tenant-scoped persistence boundary, versioned migrations, replica-set transaction wrapper and transactional outbox/dispatcher. CI replica-set tests are not production failover/restore acceptance.
- **Academic/learning:** partial lifecycle slices for admissions, calendars, courses, enrolment, Gradebook, results, learning assignments/submissions, attendance and discussions.
- **Finance:** deterministic read-only reconciliation policy and scholarship/waiver proposal foundations; durable billing/ledger/payment workflows remain incomplete.
- **Library:** catalogue/fines policy and workspace/API slices; full holdings, digital access and circulation lifecycle remain incomplete.
- **MAC/MAD:** privileged grants, audit, demo-data governance, tenant onboarding/health views and partial aggregate metric policies; full control-plane and authoritative operations remain incomplete.
- **People/communications:** profile, assignment, inbox/preferences, announcement and template foundations; full lifecycle/delivery remains incomplete.
- **Analytics/developer:** governed metric/search/export policies, API credential scope policy and event/outbox foundations; execution, artifacts, gateway and SDK lifecycle remain incomplete.
- **Offline/device:** PWA/local persistence/sync interface foundations and conflict-decision policy; durable replay, tenant/device trust and operational acceptance remain incomplete.

### Explicitly not accepted
The canonical register records 0/91 fully verified modules. Whole-module acceptance requires real authenticated end-to-end workflows, server-side authorization, tenant-isolation negative tests, persistence/migrations, audit/outbox, concurrency/rollback, browser E2E, accessibility, operational recovery and deployment evidence as applicable.

## 5. Parallel execution plan

1. **Security/data spine:** complete tenant-context propagation and deny-by-default authorization; inventory every route, worker, event, cache, storage, search and export boundary; replica-set cross-tenant/concurrency/rollback tests; production least-privilege roles.
2. **Identity and platform operations:** trusted IdP configuration, MFA/step-up/revocation; tenant provisioning; MAC config/secret control and Vercel drift/rollback design; MAD telemetry and incident workflows.
3. **Academic vertical:** admissions-to-student handoff; term/timetable dependency enforcement; learning content/assignment/assessment; Gradebook-to-record/transcript/progression.
4. **Finance and library:** durable double-entry ledger and compensating reversals; verified provider callbacks and idempotency; catalogue/hold/loan concurrency, digital entitlements and fines.
5. **People and communications:** staff/faculty appointment and assignment lifecycle; audience-safe announcements, scheduled delivery, retries and receipts; student support and records lifecycle.
6. **Analytics and developer ecosystem:** authoritative event pipeline, source authorization, search workers/indexing, query lineage, encrypted export artifacts, gateway quotas, SDK and extension lifecycle.
7. **Offline/device and resilience:** data classification, tenant/user/device-partitioned local storage, durable replay, explicit conflict decisions, revocation, backup/restore and disaster recovery.
8. **Frontend integration:** replace API-pending generic shells only when real contracts/permissions exist; add honest loading/empty/error/conflict/offline states; preserve responsive multi-card/tabbed design and keyboard accessibility.

Parallel work is dependency-aware: foundational security/data changes are shared prerequisites; domain work can proceed concurrently behind stable contracts. Do not introduce fake data or simulated successful mutations.

## 6. Repository execution and safety controls

- Primary and companion repositories both have confirmed connected-account write permissions at this audit; both default branches are `main`.
- Primary uses pnpm 10.17.1 / Node >=22; companion uses pnpm 9.15.0 / Node >=20.19. Their package manifests and code layouts are not interchangeable.
- Keep repository-specific branches, tests, lockfiles, migration numbering and CI. Port changes subsystem-by-subsystem with semantic adaptation; preserve companion-only security and replica-set evidence.
- Every PR must be checked at its exact head for mergeability, CI, CodeQL, dependency review and governance. Resolve migration collisions and branch conflicts before merge. Recheck post-merge workflows.
- No secrets, production environment variables, destructive database actions, production tenant changes or deployment credentials are to be invented or exposed. Production deployments remain credential- and acceptance-gated.
- A successful documentation commit or CI workflow is not whole-module acceptance. Keep the module count at 0 accepted until evidence supports promotion.

## 7. Immediate audit conclusion

The ecosystem has meaningful engineering foundations and many partial vertical slices, but the 91-module programme is not complete and is not production-accepted. The highest-leverage parallel stream is to finish the shared security/data/identity spine while continuing academic, learning, finance, library, MAC/MAD, people, communications, analytics, offline and developer work behind verified contracts.

**Next execution checkpoint:** reconcile the current open PR/branch inventory and exact-head checks, then choose the smallest dependency-ready implementation increments. Update both repositories' parity register only after corresponding code/test evidence is present.


## 8. Follow-up source audit — academic-term dependency adapters (2026-12-25)

A follow-up inspection of the current primary main source tree after the timetable integration merge confirms the following adapter state:

| Domain | Source evidence | Audit conclusion |
|---|---|---|
| Timetable | academic/timetable.service.ts registers the timetable in the term registry in the timetable creation transaction. | Implemented adapter; focused service test merged in PR #1149. |
| Course offering | academic/course-offering.service.ts registers on creation and releases on close, completion and cancellation. | Existing adapter; verify lifecycle through replica-set acceptance. |
| Student enrolment | academic/institutional-resource.service.ts registers on self-enrolment and calls releaseIfRegistered on withdrawal. | Existing adapter; verify legacy enrolment and withdrawal paths through integration tests. |
| Attendance | Primary API source tree currently exposes an attendance policy under learning/attendance-policy.ts, but no attendance service registration call was found. | Adapter outstanding; policy presence is not dependency integration. |
| Assessment | Gradebook/assessment migration and domain slices exist, but no assessment service registration call was found in the primary source tree. | Adapter outstanding; identify the authoritative assessment lifecycle before wiring registration/release. |
| Finance | Finance policy files exist, but no finance service registration call was found in the primary source tree. | Adapter outstanding; invoice/fee/ledger lifecycle and term semantics must be defined before wiring. |

**Required implementation contract for the remaining adapters:** register an active dependency in the same MongoDB transaction as creation of the term-bound domain record; release it in the same transaction as the terminal/cancellation mutation; use the shared dependency guard; emit the domain outbox event in that transaction; enforce tenant-scoped access; and test rollback, duplicate registration, concurrent term cancellation, legacy records and lifecycle idempotency against a replica set.

This is a source-tree audit, not a claim that no related UI or policy exists. It intentionally does not create placeholder services or infer missing domain semantics. Course-offering and enrolment adapters are not to be reimplemented. The remaining attendance, assessment and finance integrations are explicit open work.


## 9. Follow-up implementation verification — Gradebook assessment dependency (2026-12-25)

Primary repository PR #1154 is merged to main (merge commit `60e9820747f6730d254f3f46c8e66553987f6c32`). The Gradebook assessment creation transaction now registers the assessment against its course offering's academic calendar and term, using the same MongoDB session as assessment persistence and the outbox event. The implementation fails closed when the offering lacks a valid academic-term reference.

Exact-head checks passed before merge: workspace install/typecheck/build/tests, API container image, repository governance, dependency review and CodeQL. The change includes service-level and replica-set HTTP integration coverage for tenant-specific dependency registration. This closes the primary repository's assessment adapter gap identified in section 8. It does not complete the Gradebook module, academic term governance, or whole-module acceptance. Attendance and finance adapters remain outstanding; existing timetable, course-offering and enrolment adapters remain subject to broader replica-set lifecycle acceptance.


## Live repository and standards refresh — 2026-12-25 (08:17 +03:00)

### Current repository evidence

- Both repositories were rechecked through their connected GitHub accounts. Both are public, default branch `main`, and the connected accounts have admin/maintain/push permissions. This confirms write access, not repository parity.
- Primary `developulms/ulms` main now includes the Gradebook academic-term dependency adapter in the same MongoDB transaction as assessment persistence and the outbox event. It fails closed when the course offering has no valid academic-term reference. Focused service and replica-set HTTP integration coverage was added. This closes the primary assessment-adapter source gap only; it does not complete Gradebook or ACA-001.
- Companion `helloinnovators4/ulms` has a materially different source tree and package baseline. Its inspected Gradebook API still writes assessments and audit evidence transactionally, but the inspected API source tree has no matching academic-term dependency service, migration or assessment registration adapter.
- The companion's frontend course-offering contract exposes `academicTermId`, while the inspected institutional-resource authorization projection and strict migration allowlist expose `academicYear` and `termCode`. These fields must not be assumed equivalent. Trace the authoritative course-offering read/write path and canonical term identity before porting or implementing the adapter.
- Both repositories' current canonical programme model is 91 modules across 16 workstreams, 91 In progress / 0 Planned / 0 fully verified. This is a conservative tracking classification, not a claim that 91 modules are implemented. The older 25/66 execution-PR snapshot is not the current mainline catalogue.
- Open pull requests at the initial audit observation: primary 71 and companion 11. The term-dependency research PRs #1155 and #384 were merged after all four observed checks passed. Interim audit PRs #1156 and #385 were superseded and closed after those merges advanced main; refreshed audit PR #1157 (primary) and PR #387 (companion) carry the updated research. Companion PR #386 was closed as superseded when its branch update was not reflected in the pull-request head; PR #387 was opened against the same updated branch head. PR inventory must be refreshed before later merge decisions.

### Academic-term dependency adapter follow-up

Primary implementation evidence:
- `services/api/src/academic/academic-term-dependency.service.ts`
- `services/api/src/academic/gradebook.service.ts`
- `services/api/test/gradebook-assessment-http.integration.test.cjs`
- `services/api/test/academic-term-dependency-guard.integration.test.cjs`

Companion source audit evidence:
- `apps/api/src/academic/gradebook.service.ts`
- `apps/api/src/academic/gradebook.service.spec.ts`
- Companion academic API tree currently has no corresponding dependency service or migration.

Required companion work, in order:
1. Resolve the authoritative course-offering term identity and map it to the canonical academic calendar/term resource without conflating `academicTermId`, `academicYear` and `termCode`.
2. Define tenant-scoped dependency persistence, strict schema validation and unique/guard indexes using the companion migration conventions.
3. Implement a shared term dependency registry and serialization guard that is transactionally coupled to Gradebook assessment creation and terminal assessment lifecycle transitions.
4. Couple domain audit and any event/outbox write to the same transaction, preserving companion-specific authorization, audit and tenant-collection abstractions.
5. Add rollback, duplicate registration, cross-tenant isolation, concurrent term cancellation, legacy-record and idempotent release tests against the companion's MongoDB replica-set test topology.
6. Reconcile API/frontend contract and documentation only after the backend identity mapping is established. Do not copy the primary service wholesale or silently change the companion's package/lockfile baseline.

Primary remaining term adapters:
- Attendance: no registration call was found in the inspected primary source tree.
- Finance: no registration call was found; define the term-bound fee/invoice/ledger lifecycle before adding a dependency.
- Course offering and enrolment already have adapters; do not duplicate them. Timetable adapter exists and has focused test evidence. Continue full replica-set lifecycle acceptance.

### Official global research source validation

These current official sources were rechecked as design inputs; they do not establish ULMS certification or compliance:

- 1EdTech Edu-API v1.0 is listed Final; its Best Practices and Implementation Guide v1.0 is Candidate Final; its Conformance & Certification Guide is Final; and its Gradebook Service v1.0 is Public Candidate Final. Keep candidate service support explicitly labelled and do not claim conformance without the formal certification process. https://standards.1edtech.org/edu-api/ and https://standards.1edtech.org/edu-api/specifications/standards/v1p0/
- 1EdTech LTI supports secure learning-tool integration, including role/context exchange and grade return. Treat it as an optional adapter, not a dependency for native ULMS learning. https://www.1edtech.org/standards/lti
- NIST SP 800-207 defines zero-trust architecture around resource-focused access and explicit subject/device authentication and authorization; network location must not confer implicit trust. https://csrc.nist.gov/pubs/sp/800/207/final
- OWASP ASVS 5.0.0 is the stable application-security verification release. Map applicable requirements to testable ULMS controls; do not describe an internal mapping as OWASP certification. https://asvs.owasp.org/
- WCAG 2.2 is the W3C-recommended current accessibility target. Retain WCAG 2.2 AA as the engineering baseline and supplement automated checks with manual keyboard, screen-reader and real-browser acceptance. https://www.w3.org/TR/WCAG22/
- MongoDB documents multi-document ACID transactions and their availability on replica sets and sharded clusters; change streams are available on replica sets and sharded clusters. Keep transactional outbox records as the durable business-event source and use change streams as a delivery/notification mechanism, not as a substitute for outbox/idempotency. https://www.mongodb.com/docs/manual/core/transactions/ and https://www.mongodb.com/docs/manual/changestreams/

### Whole-ecosystem execution priorities

Continue all 16 workstreams in parallel behind shared acceptance gates:
1. Platform and tenant foundations.
2. Identity and access management.
3. Master Admin Console (MAC).
4. Master Admin Dashboard (MAD).
5. Admissions.
6. Academic administration.
7. Gradebook and academic records.
8. Learning and assessment.
9. Finance and payments.
10. Library services.
11. Student services.
12. Staff and faculty.
13. Communications.
14. Reporting and analytics.
15. PWA and offline.
16. Device SDK and integrations.

The highest-value shared blockers remain trusted tenant-context propagation across HTTP/workers/events/caches/search/files/exports; complete route-level RBAC/ABAC and MFA/privileged identity; MongoDB replica-set lifecycle/rollback/concurrency tests; transactional outbox/inbox and idempotent recovery; API-to-frontend contract parity; provider/deployment and secret governance; accessibility; backup/restore and live authenticated acceptance.

### Reporting and change-control rules

- Keep both repositories independently buildable with their own Node/pnpm versions, lockfiles, scripts, migrations, tests and source layouts.
- Reconcile file-by-file and subsystem-by-subsystem; never replace one repository wholesale with the other.
- Keep module status synchronized to implementation evidence. Partial policy, route, screen, scaffold, documentation or isolated CI does not equal module completion.
- A green check in one repository does not substitute for the other. Recheck exact PR head, base, mergeability, required checks and post-merge workflows.
- No production deployment, destructive database operation, tenant mutation or credential exposure is implied by this audit.


## Additional global research coverage — 2026-12-25

The global standards inventory is expanded beyond LMS-only integration:

- **Higher-education interoperability:** Edu-API v1.0 is listed Final in the 1EdTech standards portal. It targets exchange of organizations, courses, enrollments and outcomes between higher-education administrative and learning systems. The Best Practices and Implementation Guide is listed Candidate Final. Do not describe ULMS as certified without the applicable formal conformance process. https://standards.1edtech.org/edu-api/ https://standards.1edtech.org/edu-api/specifications/standards/v1p0/
- **Learning tool integration:** LTI 1.3 and LTI Advantage provide secure tool launch, role/context exchange, deep linking and assignment/grade services. Treat LTI as an adapter boundary; ULMS native learning must remain usable without external tools. Prefer LTI 1.3; avoid introducing deprecated LTI 1.1 for new integrations. https://www.1edtech.org/standards/lti
- **Roster exchange:** OneRoster 1.2 remains relevant to K-12 and mixed education ecosystems, but it is not a substitute for higher-education Edu-API. Use an explicit mapping adapter only where an institution's partner requires it. https://www.1edtech.org/specifications
- **Learning analytics:** Caliper Analytics 1.2 provides a common event vocabulary for learning activity analytics. Map internal domain events to Caliper through a governed adapter; do not make analytics depend on a third-party event schema. https://www.1edtech.org/specifications
- **Learner credentials:** Comprehensive Learner Record and Open Badges provide portable achievement/credential models. Keep issuance, verification, revocation, issuer authority and learner consent in a dedicated credential service. https://www.1edtech.org/specifications
- **Security and API lifecycle:** NIST SP 800-207 supplies the zero-trust architecture model. NIST SP 800-228 (June 2025) adds practical API protection guidance for cloud-native systems, covering API inventory/contracts, request validation, identity and authorization, service-to-service controls, rate limiting, timeouts and circuit breakers. Map these to ULMS CI and runtime policy checks. https://csrc.nist.gov/pubs/sp/800/207/final https://nvlpubs.nist.gov/nistpubs/SpecialPublications/NIST.SP.800-228-upd1.pdf
- **Application security:** OWASP ASVS 5.0.0 is a verification catalogue, not a certification claim. Select applicable controls by risk and link each to code, test and operational evidence. https://asvs.owasp.org/
- **Accessibility:** WCAG 2.2 is the accessibility engineering target. Automated scanning is insufficient by itself; require keyboard, screen-reader, zoom/reflow and assistive-technology acceptance. https://www.w3.org/TR/WCAG22/
- **Data and event durability:** MongoDB multi-document transactions are available on replica sets and sharded clusters. ULMS transactional outbox/inbox and idempotent consumers remain the domain-event source of truth; change streams are a delivery/notification mechanism, not a replacement for durable event records. https://www.mongodb.com/docs/manual/core/transactions/ https://www.mongodb.com/docs/manual/changeStreams/
- **Observability:** OpenTelemetry provides vendor-neutral traces, metrics and logs. Establish tenant-safe correlation and redaction rules; telemetry must not leak student records, tokens, secrets or cross-tenant identifiers. https://opentelemetry.io/docs/

### Research-to-implementation rule

Each adopted standard must have: (1) a bounded ULMS adapter or internal control, (2) versioned contract and ownership, (3) tenant/privacy/security review, (4) automated conformance tests where possible, and (5) an explicit status of planned / partial / implemented / accepted. Standards adoption alone does not establish certification or module completion.


## Global standards and companion API source refresh — 2026-12-25

### Verified current official research references

- **Edu-API:** 1EdTech describes Edu-API as its higher-education academic enterprise data interoperability standard, intended to exchange core data between administrative and teaching/learning systems. Use this as the preferred higher-education enterprise exchange boundary; keep internal ULMS domain contracts canonical. https://www.1edtech.org/standards/edu-api
- **LTI:** use LTI for secure external learning-tool launch and integration, never as a replacement for native ULMS learning. https://www.1edtech.org/standards/lti
- **OneRoster 1.2:** 1EdTech classifies OneRoster as the K–12 roster, gradebook and class interchange counterpart to Edu-API. Use only as a partner-specific adapter for K–12/mixed environments, not as the higher-ed core model. https://www.1edtech.org/specifications
- **Caliper Analytics 1.2:** use a governed adapter from internal domain events to standardized learning activity analytics. https://www.1edtech.org/specifications
- **CLR 2.0 and Open Badges 3.0:** 1EdTech's current CLR page lists CLR 2.0 Final and describes learner-controlled, portable, verifiable achievement records compatible with W3C Verifiable Credentials. Design issuance, issuer authority, learner consent, verification and revocation as a dedicated credential capability. https://www.1edtech.org/standards/clr https://www.1edtech.org/standards/open-badges
- **Conformance:** 1EdTech states that claiming conformance requires membership and completion of the applicable certification process. ULMS must not use certification or certified-logo claims based only on implementing a specification. https://www.1edtech.org/specifications
- **NIST SP 800-228:** the current NIST page includes the 13 March 2026 update to SP 800-228 and identifies API risks and recommended controls across API lifecycle stages. Map these to contract validation, authN/authZ, service identity, rate limits, timeout/circuit-breaker policy, runtime monitoring and CI. https://csrc.nist.gov/pubs/sp/800/228/upd1/final
- **OWASP ASVS 5.0.0:** stable application-security verification catalogue. Map selected requirements to code owners, tests and operational evidence; no certification claim. https://asvs.owasp.org/
- **MongoDB:** multi-document ACID transactions support cross-document atomic operations; change streams are available on replica sets and sharded clusters. Preserve ULMS outbox/inbox as durable event state and use change streams only as a delivery/notification mechanism. https://www.mongodb.com/docs/manual/core/transactions/ https://www.mongodb.com/docs/manual/changeStreams/

### Companion repository: additional concrete source findings

The current companion source tree shows a frontend/API contract gap that is broader than a missing Gradebook call:

- `apps/web/src/CourseOfferingWorkspace.tsx` requests `/academic/courses`, `/academic/course-offerings` and `/academic/calendars`; it builds offering mutations from `calendarId` and `termCode`.
- `apps/web/src/course-offering-input.d.mts` exposes `calendarId` and `termCode`; `apps/web/src/course-offering-contract.d.mts` and `apps/web/src/course-offering-contract.mjs` expose `academicTermId`.
- The workspace derives the calendar/term pair by splitting `academicTermId` at `:`. This is a frontend representation convention, not proof that the backend persists or validates a canonical term reference.
- `apps/api/src/app.module.ts` currently registers Gradebook, Admissions and Communications controllers, but no academic calendar/course-offering controller or academic calendar/term service was found in the inspected API module.
- `apps/api/src/security/tenant-authorization-target-loader.ts` and the strict `tenant_resource_registry` migration accept `academicYear` and `termCode` attributes, but not a canonical calendar UUID / term reference. The registry does include `term` and `course_offering` resource types.
- `AcademicTermDependenciesWorkspace` expects `/academic/calendars/:calendarId/terms/:termCode/dependencies`, and its UI says course offerings/enrolments register automatically. The companion API currently has no corresponding academic controller or dependency service in the inspected source tree.

This is an API contract and domain persistence gap, not merely a missing assessment registration method. Do not add a one-off Gradebook dependency check against caller-provided strings. First establish the authoritative calendar/term and course-offering resource API, persisted tenant-scoped canonical IDs, strict migration/indexes and transaction ownership. Then wire Gradebook, enrolment and later timetable/attendance/finance dependency registrations to that shared service. Preserve existing legacy fields during a versioned migration; never reinterpret `academicYear` as a term ID or infer a calendar identity from a display string.

### Companion academic API implementation order

1. Define canonical `AcademicCalendar`, `AcademicTerm` and `CourseOffering` persistence contracts with UUID resource identity, tenant ownership, lifecycle state, optimistic concurrency and explicit parent references.
2. Add strict versioned migrations and indexes for calendars, terms, offerings and dependency registrations; plan backfill and rollback for any existing institutional-resource projections.
3. Add authenticated controllers and services using the verified tenant context, fresh authorization targets, bounded reads, immutable tenant ownership and transactional audit/outbox writes.
4. Implement calendar/term lifecycle and offering create/list/read/update/activate/close transitions with term validity and organization/course relationship checks.
5. Implement shared dependency registry with unique registration identity and guarded term lifecycle transitions. Register/release dependencies inside the same transaction as the domain lifecycle transition.
6. Wire Gradebook assessment creation/terminal transitions, enrolment, timetable, attendance and finance only after the canonical registry exists.
7. Add replica-set HTTP tests for cross-tenant access, transaction rollback, concurrent term cancellation vs registration, duplicate/idempotent operations, archived/legacy references and optimistic concurrency.
8. Verify frontend contract end-to-end, keyboard/screen-reader accessibility and authenticated tenant journeys.

Do not claim the companion academic administration workstream or Gradebook complete until these backend APIs, migrations, tests and live journeys exist.


## Global research refresh — 25 December 2026

The following official references were rechecked for this update. Treat them as engineering inputs, not blanket certification or legal-compliance claims.

### Higher-education data interoperability
- **1EdTech Edu-API v1.0** remains the higher-education administrative interoperability baseline for persons, organizations, academic sessions, course offerings, enrollments and their relationships. Its synchronous REST/JSON specification is Final; the separate Best Practices and Implementation Guide is Candidate Final. Keep ULMS canonical domain records internally and expose standards through versioned adapters. Sources: https://standards.1edtech.org/edu-api/specifications/standards/v1p0/ and https://standards.1edtech.org/edu-api/.
- Edu-API explicitly distinguishes time-independent course templates from scheduled/delivered course offerings and describes offerings as enrollable. This reinforces the need for stable offering identity, academic-session relationships and explicit enrollment edges in both repositories. Source: https://standards.1edtech.org/edu-api/specifications/standards/v1p0/.

### Security and API lifecycle
- **NIST SP 800-228-upd1**, updated 13 March 2026, adds API risk categories and recommended controls by lifecycle stage. ULMS should map those controls to design review, schema validation, authentication/authorization, workload identity, rate limiting, runtime monitoring and CI evidence. Source: https://csrc.nist.gov/pubs/sp/800/228/upd1/final.
- **OWASP ASVS 5.0.0** is the stable application-security verification baseline. Maintain control-to-code-owner-to-test evidence and avoid claiming ASVS certification. Source: https://asvs.owasp.org/.
- **GDPR Article 5 principles** require lawful/fair/transparent processing, purpose limitation, minimisation, accuracy, storage limitation, integrity/confidentiality and accountability. ULMS data models, analytics, audit retention, exports, AI and student records need purpose and retention metadata plus institution-controlled governance. Source: https://commission.europa.eu/law/law-topic/data-protection/information-business-and-organisations/principles-gdpr_en.

### Data integrity, events and observability
- MongoDB multi-document transactions provide atomicity across documents/collections on supported replica-set and sharded topologies; use them where domain invariants span multiple records. Avoid overusing transactions where aggregate modelling is sufficient. Source: https://www.mongodb.com/docs/manual/core/transactions/.
- MongoDB change streams are available on replica sets and sharded clusters. Use them as a change-notification mechanism, not a substitute for ULMS's durable outbox/inbox, event schema registry, idempotent consumers or replay controls. Source: https://www.mongodb.com/docs/manual/changestreams/.
- OpenTelemetry is a vendor-neutral framework/toolkit for generating, exporting and collecting traces, metrics and logs; it is not itself a storage or dashboard backend. MAD must consume authoritative telemetry and preserve tenant/privacy boundaries. Source: https://opentelemetry.io/docs/what-is-opentelemetry/.

### Accessibility and AI governance
- **WCAG 2.2** is a W3C Recommendation published 12 December 2024 and applies across desktop, mobile and other device contexts. ULMS should target WCAG 2.2 AA with automated checks plus keyboard, screen-reader and task-based manual acceptance. Source: https://www.w3.org/TR/WCAG22/.
- Education-related AI capabilities require intended-purpose classification, transparency and human oversight appropriate to the actual use case. Maintain an AI system inventory and recheck the official EU AI Act timeline before each compliance release; do not make blanket claims that all educational AI uses share one legal category. Source: https://ai-act-service-desk.ec.europa.eu/en/education-and-vocational-training and https://ai-act-service-desk.ec.europa.eu/en/ai-act/annex-3.

### Architecture decisions reaffirmed
1. ULMS owns its institutional, academic, learning, finance, library, identity, credential, communication, analytics, integration and offline/device capabilities. Third-party products are optional adapters, never required for core workflows.
2. Each repository retains its own source architecture, package baseline, migration runner, test conventions and security boundaries. Reconcile evidence and domain contracts; do not bulk-copy code.
3. MAC is the privileged control plane; MAD is an evidence-based observability plane. Keep secrets as references, require scoped authorization and audit privileged actions.
4. Tenant isolation must cover HTTP, background jobs, outbox/inbox, caches, search, files, analytics, exports and device synchronization.
5. A module is complete only after authenticated end-to-end workflows, strict persistence/migrations, authorization, audit/outbox, failure recovery, replica-set and cross-tenant tests, frontend accessibility, operations and synchronized documentation pass.


## Repository execution update — 25 December 2026

- Primary PR #1158 merged as `f82a8e44a6a4f38f98eec850cad1d40ab92cf01b` (LRN-007 tenant-scoped attendance session/record API and migration 0059).
- Primary PR #1159 merged as `a44f4f4358aba88c3f3515fd601c23a0f53556eb` after five exact-commit workflows passed. It adds migration 0060 and transactionally coupled before/after attendance correction records. The module remains In Progress: permission provisioning, assignment checks, query API, database-level append-only permissions, idempotency, recurrence, bulk capture, replica-set HTTP acceptance, frontend/offline/reporting/accessibility remain open.
- Primary module catalogue, LRN-007 module specification and frontend module data were synchronized to reflect the merged evidence. Documentation push workflows are not treated as production acceptance.
- Companion PR #389 merged as `23a2e54b092e569b6a97ceb22105f2e947be416d` after four exact-head workflows passed. It records the academic API prerequisite and does not implement calendar/term/course-offering APIs.
- Primary and companion repositories remain separate implementation baselines. No source parity or live deployment is implied.


## 14. Official global standards refresh — 25 December 2026

This addendum records a fresh check of primary standards and authoritative documentation. It adds engineering guidance; it does not certify ULMS, establish legal compliance, or promote any module to complete.

### Identity, access and application security
- **OAuth 2.0 Security BCP — RFC 9700 (January 2025):** use the IETF Best Current Practice as the baseline for OAuth client and authorization-server threat handling; review deprecated/insecure flows, redirect handling, token replay and sender constraints in the actual deployment profile. Source: https://www.rfc-editor.org/rfc/rfc9700.html
- **NIST SP 800-207 — Zero Trust Architecture:** authenticate and authorize subjects and devices per protected resource; network location or institutional ownership must not create implicit trust. Source: https://csrc.nist.gov/pubs/sp/800/207/final
- **WebAuthn Level 3:** W3C published Level 3 as a Recommendation on 25 August 2026. Evaluate scoped public-key credentials/passkeys for user and privileged authentication, while preserving user consent, recovery controls and institution-approved assurance policy. Source: https://www.w3.org/TR/2026/REC-webauthn-3-20260825/
- **OWASP ASVS 5.0.0:** use its verifiable requirements to map security controls to code owners, tests and release evidence; do not claim certification or comprehensive coverage from automated scans alone. Source: https://asvs.owasp.org/

### Higher-education interoperability and platform comparison
- **1EdTech Edu-API v1.0** is the relevant higher-education enterprise exchange model for persons, organizations, academic sessions, course offerings, sections, components and enrollments. Preserve ULMS canonical domain ownership and implement versioned edge adapters. Sources: https://www.1edtech.org/standards/edu-api and https://standards.1edtech.org/edu-api/specifications/standards/v1p0/
- **1EdTech LTI** provides secure tool launch and exchange of user, role, course and grade information. Treat LTI as an optional adapter contract, not as the internal ULMS learning domain model. Source: https://www.1edtech.org/standards/lti
- **Open edX architecture** demonstrates a learning platform with documented APIs, a central LMS/course-authoring core, independently deployed applications and React micro-frontends. Adopt the lesson of stable boundaries and independent user experiences without inheriting its runtime or making ULMS dependent on Open edX. Sources: https://docs.openedx.org/en/latest/developers/references/developer_guide/architecture.html and https://docs.openedx.org/en/latest/developers/concepts/platform_overview.html
- **Frappe Education / ERPNext** is a useful open-source comparison for integrated student records, admissions, courses, fees, scheduling and student self-service. Reuse requires licence, dependency, security and ownership review; the product is not a substitute for ULMS-native workflows. Source: https://docs.frappe.io/erpnext/education-module-in-erpnext

### Data integrity, privacy, accessibility and observability
- **MongoDB transactions and replica sets:** use multi-document transactions only where domain invariants require atomic multi-record changes; validate commit/rollback, retries, failover and idempotent downstream effects on the intended topology. Sources: https://www.mongodb.com/docs/manual/core/transactions/ and https://www.mongodb.com/docs/manual/replication/
- **MongoDB Change Streams:** available on replica sets and sharded clusters; use for change notification and recovery-aware consumers, not as a replacement for durable outbox/inbox, event versioning or idempotency. Source: https://www.mongodb.com/docs/manual/changestreams/
- **GDPR Article 5:** encode purpose limitation, minimisation, accuracy, storage limitation, integrity/confidentiality and accountability into data models, exports, analytics, audit retention and records lifecycle. Source: https://eur-lex.europa.eu/eli/reg/2016/679/oj/eng/
- **WCAG 2.2:** target WCAG 2.2 AA across responsive workspaces, keyboard/focus behavior, forms, tables, dialogs, mobile/PWA states and dashboards; automated scans must be supplemented by manual assistive-technology and task-based testing. Sources: https://www.w3.org/TR/WCAG22/ and https://www.w3.org/WAI/standards-guidelines/wcag/
- **OpenTelemetry:** standardize portable traces, metrics and logs; MAD must use authoritative telemetry, controlled cardinality, redaction and tenant-safe dimensions. OpenTelemetry is instrumentation/collection, not the storage or dashboard backend. Sources: https://opentelemetry.io/docs/what-is-opentelemetry/ and https://opentelemetry.io/docs/concepts/semantic-conventions/

### ULMS decisions reaffirmed
1. Keep the 91 atomic modules and 16 workstreams; no module status changes from this research addendum.
2. Keep MAC as privileged control plane and MAD as evidence-based operational visibility; never expose privileged infrastructure controls to ordinary institutional users.
3. Keep academic, learning, identity, finance, library, communications, records, analytics, integration, offline and device capabilities first-party. Standards and external systems are replaceable adapters.
4. Enforce tenant authority through HTTP, workers, outbox/inbox, cache, storage, search, analytics, export and device paths.
5. Keep each repository's package manager, lockfile, workspace, migrations, tests and runtime architecture independently coherent. Transfer unique source only after contract and dependency review.
6. Treat a passing CI run as evidence for its exact commit and covered tests only. Whole-module completion still requires integrated lifecycle and applicable security, tenant, persistence, browser, accessibility, recovery and deployment acceptance.


## 15. Evidence refresh — 26 December 2026

This dated addendum supplements the 25 December research snapshot; it does not rewrite historical evidence or imply module acceptance.

### New repository evidence

- The canonical inventory remains 91 atomic modules across 16 workstreams, with 91 tracked In Progress, 0 Planned and 0 fully implemented/verified. Status labels describe active or partial work, not completion.
- The active Library catalog workspace increment (LIB-001, PR #692) adds a tenant-keyed React workspace using authenticated catalog GET/POST operations, search and material-type filtering, bounded results, loading/empty/error/permission states and validated record creation. Acceptance still requires exact-head CI, browser E2E, replica-set HTTP acceptance, cross-tenant negative tests, pagination, holdings/circulation and digital licensing. The PR is stacked on COM-002 and must be reviewed with its dependency ancestry.
- The University Gateway WordPress integration (PR #1166) adds a plugin foundation, allowlisted read-only academic API routes, OIDC Authorization Code + PKCE, issuer/state/nonce/PKCE binding, RS256/JWKS token validation and encrypted short-lived access-token storage. It deliberately does not grant ULMS permissions from WordPress roles or expose direct database access. Live IdP validation, token lifecycle/logout, personal/teaching/applicant workflows, stronger tenant/revocation tests, accessibility/security review and production publication remain outstanding.
- Latest exact-head CI for LIB-001 commit 7c5e00e6c6608c1f27bf8677847d974f0f9bf17d had passed dependency review, repository governance and API container-image workflows; CodeQL and the main CI workflow were still running at the last inspection. Its prior main CI run had 580 tests passing and one stale catalogue traceability assertion failing; that assertion was corrected in the new commit and awaits the replacement run.
- WordPress Gateway PR #1166 CI workflows were queued at the last inspection. No production release is claimed.

### Continued architecture decisions

- Keep the university platform as the source of truth; external portals and CMS integrations remain adapters, never alternate identity or academic authorities.
- Do not use status synchronization as a substitute for source-code synchronization between repositories.
- Keep acceptance gates evidence-driven: exact commit, passing CI, replica-set and tenant-negative tests, browser/device workflows, security/accessibility review and operational runbooks.
- Continue parallel work across all 16 workstreams, prioritising cross-cutting tenant authority, identity, persistence, audit and event correctness while progressing domain interfaces and integrations.

### Research crosswalk remains applicable

The core research references in this report remain the baseline: Moodle and Open edX extensibility patterns; 1EdTech Edu-API/LTI interoperability; MongoDB replica-set transactions/change streams; OAuth 2.0 Security BCP (RFC 9700), WebAuthn Level 3, NIST SP 800-207, OWASP ASVS 5.0, OpenTelemetry, GDPR Article 5 and WCAG 2.2. These are engineering inputs, not evidence that ULMS already conforms to every requirement.


### 26 December CI failure analysis and regression repair

A subsequent exact-head run for the LIB-001 catalog workspace branch exposed an additional API test failure in `services/api/test/notice-audiences-service.test.cjs`. The fixture retained a mutable reference to the created audience object; the simulated update mutated that same object, so the test's supposed stale version timestamp was inadvertently advanced along with the stored record. The production service correctly compares the caller's `expectedUpdatedAt` against the current persisted version and raises a conflict on stale updates. The test was corrected to capture the original timestamp as an immutable string before the update and reuse that stale value for the conflict assertion. Repair commit: `2339ee68463ad07dde055a25fee8d1246b9826a7`. This is a test-fixture correction, not a production service change. A new exact-head CI result for this commit had not yet appeared at the time of this addendum; do not treat the repair as passing until the workflow runs.


### 26 December WordPress gateway CI diagnosis and PHP compatibility repair

The WordPress gateway CI run for the initial OIDC integration commit failed before plugin activation. The PHP 8.0, 8.2 and 8.4 syntax-lint jobs identified the same parser error in `integrations/wordpress/ulms-wp/includes/class-ulms-wp-plugin.php`: the `string|false` return declarations on the token decryption/accessor helpers were not accepted by the PHP 8.0 compatibility target. The two declarations now use `string|bool`, preserving the existing `false` sentinel behaviour while keeping the declared return type compatible with PHP 8.0. Repair commit: `89269f39e4e9156b2d02e38f770dcff71b39c69b`. This is a compatibility repair only; WordPress runtime activation and Plugin Check remain unverified until the new exact-head workflow completes. The original run also emitted npm dependency audit warnings (including high/critical advisories) in the ephemeral `@wordpress/env` CI install; these need separate dependency review rather than an unsafe forced upgrade.


### 26 December stacked COM-002/LRN-001 dependency-chain typecheck repair

The parent branch for the responsive LIB-001 workspace (PR #692) is the COM-002 audience-segmentation branch (PR #691), which itself depends on the LRN-001 course-learning workspace. Auditing the parent branch's failed exact-head CI revealed that `apps/web/src/LearningWorkspace.tsx` used a widened inline course-offering type, omitting required timestamps and allowing an unconstrained status string. The parent branch now imports and uses the shared `AcademicCourseOffering` contract, matching the validated contract correction already made on the child LIB-001 branch. Repair commit: `e40494106c84a4a3d0eda4d6f6818af02d0945c2`. New exact-head checks were queued at the time of this note; do not mark the parent branch passing until CI completes. This is a prerequisite-chain repair; the stacked PRs remain drafts and must not be merged out of order.


### 26 December 2026 global standards refresh: browser OAuth BCP (RFC 10017)

A newly published IETF Best Current Practice, RFC 10017 (August 2026), "OAuth 2.0 for Browser-Based Applications" (https://www.rfc-editor.org/rfc/rfc10017.html), materially sharpens the ULMS web/PWA authentication architecture. It orders the browser OAuth patterns by security: Backend for Frontend (BFF), token-mediating backend, then browser-based OAuth client. For the ULMS web application and privileged MAC/MAD surfaces—which handle sensitive student, staff, finance and institutional data—the preferred architecture is a BFF that acts as a confidential OAuth client, keeps access/refresh tokens server-side, exposes only a secure cookie-backed session to the browser, and proxies resource requests. The BFF must still enforce CSRF protections, strict origin boundaries, session rotation/revocation, tenant binding and server-side authorization; BFF does not neutralize malicious same-origin JavaScript that can issue actions as the user.

RFC 10017 explicitly rejects the implicit grant and resource-owner-password grant for browser OAuth, and says browser-based OAuth clients should use Authorization Code with PKCE. It also warns that browser-only OAuth clients are not recommended for business applications, sensitive applications or personal-data processing. Therefore: do not place ULMS access/refresh tokens in localStorage or IndexedDB; do not make a Service Worker the OAuth client/token vault; keep offline synchronization queues limited to explicitly approved, encrypted, tenant-bound business payloads and idempotency metadata, never credentials. Use the BFF/session architecture for web/PWA, and assess native-device OAuth separately under RFC 8252. This guidance is an architecture requirement and audit target, not a claim that the current application already satisfies it.

Related official references refreshed: RFC 9700 OAuth 2.0 Security BCP (January 2025, https://www.rfc-editor.org/rfc/rfc9700.html); 1EdTech Edu-API v1.0 higher-education entities and REST exchange (https://standards.1edtech.org/edu-api/specifications/standards/v1p0/); LTI 1.3 secure tool launch (https://standards.1edtech.org/lti/); MongoDB replica-set transactions (https://www.mongodb.com/docs/manual/core/transactions/) and change streams (https://www.mongodb.com/docs/manual/changestreams/). These reinforce standards-first adapters around an ULMS-owned core, atomic business transitions on replica sets, and durable integration/event processing.


## 16. WordPress gateway PHP syntax audit and repair — 26 December 2026

The exact-head WordPress gateway CI run `51990709890` failed on the `feature/ulms-wp-foundation` branch. Its PHP 8.0, 8.2 and 8.4 syntax-lint jobs all identified a PHP parse error in `integrations/wordpress/ulms-wp/includes/class-ulms-wp-plugin.php`, and the WordPress runtime could not activate the plugin. Root cause: an apostrophe in the single-quoted privacy-policy string (`WordPress's` in the phrase describing the authentication salt) terminated the PHP string early. The source phrase was corrected to `site authentication salt` in commit `de18e7dfc24ab91198c8abd1d4432dbcd3d9ec83` on `feature/ulms-wp-foundation`. A new exact-head workflow was created for that commit (`52000780718`); at the time of this record, its PHP 8.0/8.2/8.4, WordPress runtime and remaining checks were still running. An earlier successful run on parent commit `d78f21dde2eed47923f5a0b838bac8dbee97941c` is not evidence that the repair commit itself passed. Keep PR #1166 in draft pending exact-head checks and subsequent live IdP/E2E acceptance.


## 17. Communications parent-branch catalogue drift repair — 26 December 2026

A CI audit of PR #691 (`feature/com-002-audience-segmentation`) found that its module data and documentation still carried an older 28-In-progress/63-Planned snapshot, while its two integrity tests disagreed internally (25/66). The current mainline catalogue defines 91 unique atomic modules, all tracked In progress, none Planned, and none fully accepted. The parent branch was reconciled across `apps/web/src/module-catalog-data.ts`, both catalogue integrity tests, `docs/ULMS-91-Module-Catalog.md`, and `docs/frontend/91-module-frontend-traceability-matrix.md`. The latest repair commit is `ff6c2ca1e71f2a92e9b3491da93da0eaa2552a81`. Exact-head CI for that commit was queued at the time of this note; prior runs on the older branch head are not evidence of this repair passing. Dependent PR #692 remains stacked on PR #691 and must not be merged independently.


## 18. 26 December repository parity and exact-head CI follow-up

A direct comparison of the two repositories' canonical 91-module catalogues found 91 unique module IDs in each, with no IDs missing from either side and no duplicate IDs. The two catalogue headers had drifted in audit date (developulms mainline said 22 December; recovered mainline said 25 December); both were refreshed to 26 December 2026 without changing module scope or status. Catalogue date-refresh commits: developulms `7a068a58342e0e558511b3adebeb8f123028b2e3`; helloinnovators4 `f5944ed61ffce03e79dd2d7ff8784d3753117f47`. This confirms catalogue-ID parity only; it does not establish full source-code parity.

The WordPress gateway syntax repair on `feature/ulms-wp-foundation` commit `de18e7dfc24ab91198c8abd1d4432dbcd3d9ec83` subsequently passed the exact-head WordPress runtime activation, PHP 8.0/8.2/8.4 plugin smoke checks, and packaging workflow (`52000780718`). PR #1166 remains draft because live institutional IdP registration, refresh-token rotation/logout lifecycle, tenant/revocation E2E, accessibility and compatibility review, and production acceptance remain outstanding.

The communications parent branch PR #691 was reconciled to the 91/0 catalogue baseline at `ff6c2ca1e71f2a92e9b3491da93da0eaa2552a81`. Exact-head CI (`52000951464`) failed on a stale learning-workspace session-expiry assertion: the test expected the earlier copy, while `LearningWorkspace.tsx` correctly includes course offerings in the current expiry message. The assertion was corrected in commit `1ac5bec75b222a3bbffba591e8865d51e3147305`. A new exact-head workflow for `1ac5bec75b222a3bbffba591e8865d51e3147305` had not yet appeared at the time of this note; do not mark the branch green until it does. Governance, dependency review, API container and CodeQL had passed on the preceding catalogue-reconciliation commit, but main CI failed, so that earlier run is not a clean gate.


## 19. Follow-up to COM-002 exact-head CI — 26 December 2026

After section 18, the catalogue-reconciliation commit `ff6c2ca1e71f2a92e9b3491da93da0eaa2552a81` completed CI with a single test failure: `apps/web/src/learning-assignment-workspace.test.mjs` still asserted the old session-expiry message, while `LearningWorkspace.tsx` had the current wording that also names course offerings. The test assertion was updated to match the current workspace contract in commit `1ac5bec75b222a3bbffba591e8865d51e3147305` on `feature/com-002-audience-segmentation`. A fresh exact-head CI (`52001200836`) was running for that commit at the time of this note; governance had passed, CodeQL and API container checks were in progress, and dependency review was queued. The fix is committed, but the branch is not yet verified green. PR #691 remains a draft stacked on `feature/lrn-001-course-learning-workspace`; its child PR #692 must remain dependent on it.


## 20. COM-002 audience optimistic-concurrency test fixture repair — 26 December 2026

The exact-head CI for COM-002 commit `1ac5bec75b222a3bbffba591e8865d51e3147305` failed one service test: `replaces audience policy only with the current version` expected a stale-version `ConflictException`, but the test's `created` object was a mutable reference updated in place by the fake collection. The supposed stale timestamp therefore advanced with the record and was no longer stale. The fixture now snapshots `const staleVersion = created.updatedAt.toISOString()` before the update and reuses that immutable value for the conflict assertion. Repair commit: `408b397ea13ec899f39887003355e2ab65fb54d1` on `feature/com-002-audience-segmentation`. This is a test-fixture correction; the service's optimistic concurrency guard was not weakened or changed. A new exact-head CI result for `408b397ea13ec899f39887003355e2ab65fb54d1` was not yet visible when this entry was written; the branch remains unverified until its checks complete.
