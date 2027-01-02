# ULMS global ecosystem research and live repository audit — 24 December 2026

## 1. Non-negotiable architecture rule: independent native technology

ULMS develops, owns, operates and evolves its own technology. External products, standards and open-source projects are research references, not required runtime services or authorities. The native ecosystem must continue to work when every external education-platform adapter is disabled.

External compatibility is permitted only as an optional, replaceable edge adapter (for import/export or explicitly requested institutional interoperability). Native domain services must depend on ULMS-owned contracts, data models, policies and engines.

### Capability research translated into ULMS-owned engines

| Research reference | Capability studied | ULMS native technology |
|---|---|---|
| Edu-API | Higher-education organization, course, enrollment and outcome exchange | Institutional Registry and Academic Data Fabric |
| LTI | Secure external learning-tool launch and service boundaries | Native Tool Runtime, Extension Registry and Capability Broker |
| QTI | Assessment item, test, delivery and result interchange | Assessment Authoring, Item Bank, Exam Delivery, Scoring and Moderation Engine |
| Caliper | Learning activity vocabulary and analytics | First-party Activity Event Contract, Event Pipeline and Learning Intelligence Engine |
| Open Badges / CLR | Achievement assertions and learner records | Credential Issuance, Signing, Verification, Revocation and Learner Record Engine |
| CASE | Competency and academic-standard frameworks | Competency Graph and Outcomes Alignment Engine |
| Common Cartridge | Learning resource packaging and course structure | Native Course Package, Manifest, Versioning and Import/Export Engine |
| SCORM / xAPI | Content runtime and experience events | Native Learning Content Runtime and Experience Event Engine |
| OAuth / OIDC | Identity federation and authorization | ULMS Identity, Session, Policy and Trust Platform |
| External workflow products | Workflow orchestration patterns | ULMS Workflow, Durable Job and State-machine Engine |

Do not copy proprietary implementation code. Study public specifications, open-source implementations and documented behavior; implement original ULMS code and schemas with clean-room provenance and license review. Protocol compatibility is a separate product decision and must not control ULMS identity, tenant membership, grades, finance or credential trust.

## 2. Global research coverage and design implications

The research programme covers the full university ecosystem, not only the LMS:

1. **Platform and multi-tenancy:** tenant lifecycle, tenant-scoped persistence, configuration, regional settings, feature policy, isolation, audit, data residency and tenant-aware operations.
2. **Identity and security:** account lifecycle, sessions, MFA, SSO/IdP boundaries, RBAC/ABAC, privileged approval, workload identity, secrets, device trust, privacy and security testing.
3. **Academic administration:** institutional structure, faculties/departments, programmes, curriculum, academic calendars, admissions, applications, registration, progression, timetable and academic rules.
4. **Learning operations:** course spaces, content authoring/versioning, resources, activities, assignments, submissions, feedback, attendance, virtual learning experiences and content delivery.
5. **Assessment and records:** question banks, exams, assessment delivery, scoring, moderation, gradebook, grade review, results release, transcripts, credentials and verification.
6. **People:** student/staff/faculty profiles, affiliations, responsibilities, documents, lifecycle, privacy and access.
7. **Finance:** fee schedules, invoices, payment intents, provider-neutral payment adapters, receipts, refunds, ledger, reconciliation, financial controls and reporting.
8. **Library:** catalogue, metadata, holdings, digital resources, loans, reservations, circulation, renewals, fines and entitlements.
9. **Communications:** announcements, audience segmentation, templates, preferences, delivery channels, messaging, notifications, delivery status and audit.
10. **MAC — Master Admin Console:** privileged platform control plane for tenant provisioning, environment/configuration, secrets references, provider registry, deployment, security policy and isolated demo-data governance.
11. **MAD — Master Admin Dashboard:** evidence-backed view of tenant onboarding, platform health, service performance, resource utilization, finance metrics, alerts and incidents. MAC controls; MAD observes.
12. **Integration fabric:** internal API contracts, adapter registry, signed webhooks, durable outbox/inbox, retries, idempotency, dead-letter handling and event versioning.
13. **Developer ecosystem:** developer portal, API keys/scopes/quotas, native SDKs, extension manifests, capability grants, sandbox, conformance harness and version lifecycle.
14. **Offline and devices:** PWA, service worker, tenant/user-partitioned IndexedDB, device registration/trust, durable sync queue, conflict policy, revocation and secure local purge.
15. **Operations and reliability:** provider-neutral deployment plans, health probes, observability, SLOs, background workers, backups, restore drills, incident response, rollback and disaster recovery.
16. **Reporting, search and insights:** governed metrics, institutional reporting, cross-domain search, learning analytics, data lineage, retention and privacy-aware exports.

### Comparative research set

- Moodle, Open edX and Sakai: course lifecycle, content, roles, activities, assessment and extension patterns.
- Canvas and other commercial LMS products: workflow and user-experience benchmarking only; no dependency or copying.
- Frappe Education and ERPNext: academic administration, accounting and operational workflow patterns.
- University SIS/ERP/library/identity products: admissions, student records, timetables, finance, circulation and identity lifecycle.
- Open-source data, search, workflow, observability, PWA and security projects: architecture patterns, license review, threat models and test strategies.

Open edX's documented architecture separates learner LMS experiences, course authoring, independently deployed services, background work and search. This is a useful decomposition reference, not a reason to adopt its runtime or stack: https://docs.openedx.org/en/latest/developers/references/developer_guide/architecture.html

### Public standards and governance research

- 1EdTech standards catalogue: https://standards.1edtech.org/ and https://www.1edtech.org/specifications
- Edu-API, LTI, QTI, Caliper, CASE, CLR/Open Badges and Common Cartridge capability descriptions: https://www.1edtech.org/standards/details
- MongoDB replica sets, multi-document transactions and change streams: https://www.mongodb.com/docs/manual/replication/ ; https://www.mongodb.com/docs/manual/core/transactions/ ; https://www.mongodb.com/docs/manual/changestreams/
- Web accessibility: WCAG 2.2, https://www.w3.org/TR/WCAG22/
- Security engineering: OWASP ASVS, https://asvs.owasp.org/ ; NIST Zero Trust Architecture, https://csrc.nist.gov/pubs/sp/800/207/final
- Privacy/regulatory design review: GDPR and applicable EU/national education, records, financial and accessibility requirements. Compliance must be assessed by qualified reviewers; this research note is not a compliance certification.

MongoDB transactions are available on replica sets and sharded clusters; production acceptance must therefore exercise the replica-set topology, transaction retries/rollback and tenant boundaries rather than relying on standalone-memory tests. Change streams can support event-driven processing, but do not replace a transactional outbox or application-level delivery guarantees.

## 3. Canonical 91-module programme

The current canonical inventory is 91 atomic modules across 16 workstreams:

| # | Workstream | Modules |
|---:|---|---:|
| 1 | Platform and tenant foundations | 6 |
| 2 | Identity and access management | 8 |
| 3 | Academic administration | 8 |
| 4 | Learning operations | 8 |
| 5 | Grades and academic records | 5 |
| 6 | Student, staff and faculty | 5 |
| 7 | Finance and payments | 7 |
| 8 | Library services | 5 |
| 9 | Communication and notices | 5 |
| 10 | Master Admin Console | 5 |
| 11 | Master Admin Dashboard | 5 |
| 12 | Integration and orchestration | 5 |
| 13 | Developer ecosystem | 4 |
| 14 | Offline and device capabilities | 5 |
| 15 | Operations and reliability | 6 |
| 16 | Reporting, search and data insights | 4 |
| | **Total** | **91** |

Catalogue classification is not completion evidence. The latest previously verified mainline catalogue marked 91 In progress, 0 Planned and 0 fully accepted. Treat all modules as incomplete until their module-specific acceptance criteria pass. Re-read the canonical catalogue at the target commit before changing these labels.

## 4. Verified implementation snapshot and remaining acceptance

This is a repository-evidence snapshot, not a claim that the full product is operational.

- **Platform/tenant:** tenant-aware configuration and policy foundations exist. End-to-end immutable trusted tenant context across every HTTP, worker, integration and persistence path still requires proof.
- **Identity/access:** OIDC/PKCE session foundations, MFA policy and RBAC/ABAC foundations exist. Production identity-provider lifecycle, privileged controls, revocation and full negative acceptance remain incomplete.
- **Academic:** calendar, curriculum, admissions, timetable and progression slices exist. Cross-domain registration-to-completion lifecycle is not accepted end-to-end.
- **Learning:** course workspace, content/activity foundations and assignment/submission lifecycle exist. Full content delivery, attachment security, learning journeys, assessment/exam and gradebook integration remain incomplete.
- **Grades/records:** attributed grade-entry and independent review foundations exist. Moderation, release, transcript and credential workflows require complete acceptance.
- **People:** profile/responsibility/document metadata foundations exist. Full privacy, lifecycle, authorization, audit and browser acceptance remain outstanding.
- **Finance:** fee schedule, payment-attempt and refund policy foundations exist. Ledger posting, reversals, reconciliation and live payment acceptance remain incomplete.
- **Library:** catalogue, resource, circulation, reservation and fine-policy slices exist. Full operational circulation, entitlement, inventory and user workflows remain unaccepted.
- **Communications:** audience, localized template and preference foundations exist. Durable delivery orchestration, provider failure handling, user-facing messaging and audit need end-to-end acceptance.
- **MAC:** platform configuration/security policy, provider registry and deployment-operation lifecycle foundations exist in open work. They do not constitute a complete provisioning/deployment engine. Secret values must remain in a secure secret manager; MAC should govern references and access policy, not expose secrets.
- **MAD:** health snapshot/metric foundations exist. No complete live operational intelligence product is accepted.
- **Integration/developer:** event contracts, identifiers and adapter foundations exist. Native SDK/extension lifecycle, durable event fabric, webhook security and developer sandbox remain incomplete.
- **Offline/device:** tenant-partitioned IndexedDB and sync/conflict-policy foundations exist. Full durable sync, authorization expiry, device revocation, conflict review and secure purge remain incomplete.
- **Operations:** deployment/recovery policy and worker foundations exist. Provider deployment, rollback, backup/restore drills, incident exercises and SLO evidence remain outstanding.
- **Analytics/search:** first-party event contract and identifier hardening exist. Durable authorized ingestion, storage, processing, retention, governed metrics, search and MAD integration are not accepted.

### Specific merged implementation evidence

- Primary PR #1072 merged the independent native-technology ownership decision; companion PR #359 merged the corresponding decision. This records the architecture rule; it does not implement all native engines.
- Primary PR #1067 merged at commit `117ea0b1f290f891c379e6cd919dd0c142bfc5da7`. It added focused LRN-004 submission lifecycle tests and acceptance documentation; exact-head CI, CodeQL, Dependency Review, API container image and repository governance checks passed at merge time. This is a focused test/documentation increment, not a complete learning module.
- Primary PRs #1069 and #1070 added first-party learning telemetry contract and opaque identifier hardening foundations; not a durable analytics pipeline.

LRN-004 remaining work includes replica-set HTTP concurrency, cross-tenant negative and rollback tests; unique-index race coverage; secure attachment scanning/storage; late-policy extensions; gradebook/notification integration; browser acceptance.

## 5. Live GitHub repository access and PR audit — 24 December 2026

The connected GitHub API returned:

- `developulms/ulms`: 55 open pull requests.
- `helloinnovators4/ulms`: 7 open pull requests.
- Primary repository `developulms/ulms` is accessible with admin/push permission through its connected account.
- Companion repository `helloinnovators4/ulms` is currently readable but the connected account returned `admin=false`, `maintain=false`, `push=false`. Therefore, do not claim that this session can push updates to the companion repository. Its open PRs include draft synchronization work.
- The two repositories have previously matched for the canonical catalogue and selected research/architecture documents. That is file-level parity only; full source-tree parity has not been established.
- The primary repository's last pushed commit in this audit was 24 December 2026 at 05:47:41 UTC; the companion repo's last pushed commit was 05:47:46 UTC. Push timestamps do not prove source parity.

The open PR inventory contains many draft and stacked branches, including current MAC deployment lifecycle/provider registry/idempotency work and parallel slices for academic progression, finance, library, offline sync, records, communication, analytics, learning and people. Draft status, stacked bases and mergeability must be checked before promotion or merge. Do not merge a PR merely because its branch exists or a previous check passed.

## 6. Parallel execution plan and shared acceptance gates

Run the following lanes in parallel, with one integration owner for shared contracts, migrations, route registries and catalog files:

A. Shared platform: trusted tenant context, auth/session policy, privileged workload identity, audit, MongoDB native driver, replica-set transactions, migration/index governance, outbox/inbox and integration tests.
B. MAC and operations: provider registry, fenced/idempotent deployment operations, secret references, environment sync, approval policy, provider adapters, verified deploy/rollback and isolated synthetic demo-data lifecycle.
C. Frontend: complete authenticated role/domain workspaces; replace "API pending/not executable" placeholders only when matching authenticated API workflows exist; responsive web/PWA, Google Fonts and accessibility.
D. Academic and People: admission through enrollment/progression, academic records, staff/faculty responsibilities and protected documents.
E. Learning/assessment/records: content runtime, assignments/submissions, item bank, examinations, scoring, gradebook, moderation, results, transcript and native credentials.
F. Finance/library/communications: ledger and reconciliation, refunds, circulation/holds, notices, templates, delivery, preferences and audit.
G. Native integration/developer/analytics: first-party API/SDK, extension sandbox, durable events, learning analytics, search and MAD metric contracts.
H. Offline/devices: tenant/user partitioning, durable replay, idempotency, conflict rules, expiry/revocation and secure purge.

Every module must pass, as applicable: unit and service tests; authenticated HTTP tests; cross-tenant and role-negative tests; replica-set migration/index/transaction tests; concurrency/retry/rollback; audit/outbox evidence; browser/mobile responsive and accessibility checks; operational deployment/recovery evidence; catalogue and documentation synchronization.

Do not use last-write-wins for authoritative grades, identity, enrollment or finance records. Never expose platform infrastructure controls to ordinary institutional users. Synthetic demo data must be isolated from production and explicitly controlled by MAC. MAC is the control plane; MAD is the observability/decision-support plane.

## 7. Repository reconciliation rules

1. Preserve unique files, branches, commits and PR history in both repositories.
2. Compare trees and module-level source paths; do not infer whole-repository parity from a matching catalogue or research document.
3. Promote a single canonical mainline only through reviewed PRs; keep the companion repo as an explicitly reconciled mirror until write access is restored.
4. Avoid blindly cherry-picking stacked PRs or duplicating changes already present under different commits.
5. Record module ID, implementation commit, exact-head CI, tests, security evidence and acceptance decision for every status change.
6. No background work is implied by this report. Work proceeds only during an active tool-enabled execution.

## 8. Sources and caveats

Public research sources above are capability references, not a statement of conformance or legal compliance. Open-source code reuse requires repository-specific license and provenance review. This document does not claim that all 91 modules are implemented, that the two source trees are synchronized, or that ULMS is production deployed.


## 9. Follow-up live verification — 24 December 2026

A subsequent live check reconfirmed the primary repository default branch at `ce76c6b1aee15863b7a9c9db48c999891facd420`, with 55 open PRs. The research audit PR #1073 remains open and draft at head `e06a6b9614b4d1db2e3365a266f6932d2bac4359`; it is mergeable according to the API, but mergeability is not approval. Its exact-head workflow snapshot showed Dependency Review and Repository Governance successful, while CodeQL and ULMS continuous integration were still in progress. No merge or application-code completion is claimed for #1073.

The current frontend source was rechecked at `apps/web/src/DomainWorkspace.tsx` (blob `a63846ee061e24b81c20eef7d5b914654817f5ee`). The generic domain workspace remains a descriptive workspace shell, not a substitute for connected domain transactions. Issues #517 and #641 remain open and explicitly track the full 91-module authenticated frontend lifecycle. This is a material acceptance gap and must remain visible in programme reporting.

The live canonical catalogue at `docs/modules/catalog.md` remains 91 modules, 91 In progress, 0 Planned and 0 fully accepted. These labels are not evidence that the modules are operational. The frontend package exposes typecheck, build, PWA verification and Node test scripts; this audit did not execute those commands, so no new local build/test pass is asserted.

Current implementation priorities are unchanged: (1) shared tenant/identity/replica-set/outbox acceptance; (2) authenticated frontend API integration; (3) MAC deployment lifecycle with fencing and idempotent replay; (4) native domain engines and cross-domain workflows; (5) replica-set, browser, security and operational acceptance. Continue the existing stacked PR work only after rechecking each branch's base, exact-head CI and mergeability. Do not mark a module complete from documentation, UI presence, catalogue status or policy foundations alone.


## 10. Follow-up native architecture research and security hardening — 24 December 2026

### Additional public research references

- The 1EdTech standards portal groups Edu-API and LTI under integration, QTI and Common Cartridge under content, Caliper under data/analytics, and Open Badges/CLR under credentials. ULMS uses these as capability research inputs only; native ULMS contracts and engines remain authoritative.
- Open edX documents a central learning/course-authoring platform supported by independently deployed applications and micro-frontends. ULMS can use this as a decomposition and ownership research example without importing Open edX runtime dependencies.
- Moodle documents a modular core with plugin extension points and consistent installation, upgrade, permission and configuration handling. ULMS should apply the general governance lesson to its own extension contracts, rather than coupling core business domains to third-party plugins.
- WCAG 2.2 is a W3C Recommendation and should be the accessibility acceptance baseline for ULMS responsive web and PWA interfaces.
- Credential research must cover issuer identity, achievement criteria, evidence, digital signatures, learner-controlled portability, verification and revocation—not merely badge graphics.

Reference URLs:
- https://standards.1edtech.org/
- https://www.1edtech.org/standards/clr
- https://www.1edtech.org/standards/open-badges
- https://docs.openedx.org/en/latest/developers/references/developer_guide/architecture.html
- https://docs.moodle.org/dev/Moodle_architecture
- https://www.w3.org/TR/wcag/

### New code hardening increment: MAC worker actor binding

A concrete authorization/audit gap was identified in the draft MAC deployment lifecycle policy: a queued-to-executing transition validated the trusted worker lease, but did not require the request's `actorId` to equal the worker identity in trusted execution context. That could allow a caller to supply a different actor label for a worker-owned transition, weakening audit attribution.

A focused stacked PR was created:
- PR #1076: https://github.com/developulms/ulms/pull/1076
- Branch: `fix/mac-worker-actor-binding`
- Base: `implementation/mac-deployment-operation-policy` (PR #1066)
- Commits: `d4ed23195d8b41712a24e353cecad81dd9f5d679` (policy) and `0fb593a14cc33af09323dbf19fab5d9c66943f34` (regression test).
- Change: reject queued-to-executing transitions unless `request.actorId === trustedContext.workerId`, with code `WORKER_ACTOR_MISMATCH`; tests cover spoofed actor IDs, mismatched worker context and valid matching identity.
- PR #1076 is draft and intentionally stacked on #1066 because the policy module is introduced there. The exact-head workflow query returned no runs at the time of this update. Tests have not been executed in this environment. Do not merge before #1066 is reviewed/merged, the stack is reconciled, and exact-head CI passes.

This is a focused security increment, not a complete MAC deployment engine or completed module.


## 11. MAC deployment lease audit increment — 24 December 2026

A follow-on security/audit increment was authored in PR #1077:
- URL: https://github.com/developulms/ulms/pull/1077
- Branch: `fix/mac-worker-lease-audit`
- Head: `c5dec715039b8a940c4aa46264bfdb67dc00f596`
- Base: `fix/mac-worker-actor-binding` (PR #1076), which is stacked on PR #1066.
- Adds append-only `leaseHistory` entries for deployment worker lease claims and reclaims, recording worker ID, fencing token, claim timestamp, expiry and previous fencing token.
- Adds replica-set integration assertions for the initial claim and subsequent reclaim audit records.
- PR #1077 remains draft and has no verified test/CI result in this environment. It must be integrated after PR #1066 and #1076 in dependency order. This increment is not a complete MAC deployment implementation.

The three-step MAC change chain is therefore: #1066 deployment operation lifecycle and fencing foundation; #1076 bind execution audit actor to trusted worker identity; #1077 persist lease claim/reclaim audit history. All three remain subject to review, rebase/stack reconciliation, exact-head CI and replica-set acceptance.


## 12. Global standards and European credential research refresh — 24 December 2026

Official source review confirms the following capabilities to study and independently implement in ULMS. These are research inputs and optional interchange boundaries, not runtime dependencies:

- 1EdTech maintains specifications covering Edu-API, LTI, OneRoster, QTI, Caliper, CASE, Common Cartridge, Open Badges and Comprehensive Learner Records. ULMS maps these capabilities to its own institutional data fabric, tool runtime, roster model, assessment engine, event analytics, competency graph, content package engine and credential/learner-record services.
- LTI describes secure remote-tool launches and service integrations. ULMS should keep its own identity, authorization, tenant context and execution sandbox authoritative; any LTI compatibility adapter remains optional and isolated.
- QTI addresses exchange of assessment items, tests and result data. ULMS's native assessment engine must own item authoring, delivery, scoring, moderation, accommodations and immutable attempt history.
- CASE addresses machine-readable competency frameworks and relationships. ULMS should own its competency graph, versioning, mapping and curriculum/outcome alignment.
- Open Badges 3.0 aligns with W3C Verifiable Credentials Data Model v2.0 and supports achievement/skill claims, cryptographic proofs and learner presentations. ULMS should own issuer keys, signing policy, verification, revocation and learner consent; interoperability export is a boundary capability.
- European Digital Credentials for Learning are multilingual, electronically sealed credentials with verification checks and learner-controlled sharing. ULMS should research ELM/eIDAS trust requirements and keep EU credential export/verification adapters independent from its native credential trust core.
- MongoDB documents multi-document ACID transactions across replica sets and sharded clusters. ULMS should use transactions only where cross-document atomicity is necessary, with tenant-scoped repositories, bounded transaction work, idempotency, durable outbox and replica-set acceptance tests.

Primary official research sources:
- 1EdTech specifications catalogue: https://www.1edtech.org/specifications
- 1EdTech LTI: https://www.1edtech.org/standards/lti
- 1EdTech QTI: https://www.1edtech.org/standards/qti/index
- 1EdTech CASE: https://www.1edtech.org/standards/case/about
- Open Badges 3.0 specification: https://www.imsglobal.org/spec/ob/v3p0
- European Digital Credentials: https://europass.europa.eu/en/european-digital-credentials
- MongoDB transactions: https://www.mongodb.com/docs/manual/core/transactions/

These specifications are not interchangeable with ULMS's own domain model. Any adapter must be replaceable, separately permissioned, tenant-scoped, auditable and disableable without disabling the native ULMS capability.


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


## 13. Live repository and global research refresh — 24 December 2026, 12:15 UTC

This section supersedes earlier live-count and access statements in the historical checkpoints above. Earlier snapshots are retained as history; do not treat them as current.

### Current GitHub evidence

- Primary development repository: `developulms/ulms`, default branch `main`, observed main head `09c31f9d3a6755cded4e1fbaa851bba5c4a68961`.
- Companion repository: `helloinnovators4/ulms`, default branch `main`, observed main head `83ba8105e47dbb3cdaf849050ee9655e6e1f9048`.
- Connected GitHub metadata currently reports admin, maintain and push permissions for both repository connections.
- Open pull requests returned by the GitHub search API: 71 in the primary repository and 9 in the companion repository. The returned primary and companion PRs are drafts; draft status is not a completion or merge approval.
- The canonical primary catalogue on main records 91 unique modules, 91 In progress, 0 Planned, 0 fully implemented/verified and 0 production-accepted. This is a delivery-tracking classification, not a claim that all modules are implemented.
- Catalogue parity is not source-tree parity. Preserve each repository's distinct backend architecture and require module-level semantic comparison before porting code.

### New mainline implementation evidence

The current primary catalogue records the following merged partial increments:
- PR #1085 — PLT-001 tenant-membership claim hardening; merged at `aabf1aae2b999483930ac8c66e2696a65b65a719`.
- PR #1088 — COM-005 recipient in-app preference enforcement; merged at `93ffe39f19ace03fb1ed9950222e28122d544a5a`.
- PR #1090 — ANA-002 metric input and sensitive-field hardening; merged at `45913fa5b4bcaa2fec864e68610b744702d2fbc0`.
These are partial security increments, not completed modules or production acceptance.

Additional primary draft increments include #1091 FIN-006, #1092/#1097 LIB-003, #1093 COM-001, #1094 PPL-002, #1095 PPL-001 and #1096 FIN-002. PR #1084 advances MAC worker recovery/heartbeat policy. They remain drafts; do not infer module completion from passing focused tests or workflow checks.

The companion repository has current draft increments #363 (COM-003 notification input hardening) and #364 (COM-005 communication preference input hardening), alongside older parity and regional-settings work. The companion's `apps/api/src` layout is not interchangeable with the primary repository's `services/api/src` layout. Port only after a domain and contract mapping.

### Current exact-head research-document verification

- Research audit PR #1073 is open and draft on branch `docs/ulms-live-audit-2026-12-24`, head `24b5ea87cfe641b795604913a097f373d1c7748e`.
- Its exact-head GitHub Actions snapshot reports ULMS continuous integration, CodeQL, Dependency Review and Repository Governance completed successfully.
- It remains draft and unmerged. Passing these checks does not substitute for review or authorize promotion of a draft.

### Expanded global research implications

Research comparisons cover Moodle's modular core/plugin governance; Open edX's LMS/course-authoring separation, independently deployed services, micro-frontends and background processing; Sakai's university-oriented teaching and feedback; and Frappe Education/ERPNext's joined academic-administration and accounting workflows. These are design references only. ULMS must implement original native services and retain independent operation.

Additional primary sources:
- Moodle architecture: https://docs.moodle.org/dev/Moodle_architecture
- Open edX architecture: https://docs.openedx.org/en/latest/developers/references/developer_guide/architecture.html
- Sakai: https://www.sakailms.org/
- Frappe Education: https://docs.frappe.io/education/introduction
- MongoDB multi-tenant architecture: https://www.mongodb.com/docs/atlas/build-multi-tenant-arch/
- OWASP Multi-Tenant Security Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Multi_Tenant_Security_Cheat_Sheet.html
- NIST Zero Trust implementation guide: https://pages.nist.gov/zero-trust-architecture/
- OpenTelemetry: https://opentelemetry.io/docs/what-is-opentelemetry/
- WCAG 2.2: https://www.w3.org/TR/WCAG22/

### Execution controls and remaining acceptance

Continue all 16 workstreams in parallel, but integrate shared tenant context, identity, authorization, migration/index policy, transactional outbox and audit through a controlled shared-foundation lane. Domain lanes must not invent competing identity, tenant or event contracts.

Every module remains incomplete until its own acceptance register records: implementation commit; focused unit/service tests; authenticated HTTP behavior; role and cross-tenant negative tests; replica-set transaction, concurrency and rollback tests where applicable; audit/outbox evidence; browser/PWA and accessibility tests; operational recovery evidence; and synchronized documentation/catalogue state.

No production deployment, external standards certification, legal compliance, complete-module acceptance or autonomous background execution is implied by this audit. Tool-enabled work occurs during active execution sessions only.


## 14. Expanded global research register — 24 December 2026

### Comparative systems and transferable design lessons

| Research domain | Reference systems / practices | ULMS-native development outcome |
|---|---|---|
| University administration | AIMS/ACMIS comparative study, higher-education SIS patterns | Institution lifecycle, governance, academic structure and registrar workflows |
| Learning management | Moodle, Open edX, Sakai | Native course runtime, authoring, activity, assessment and collaboration engines |
| Academic records | Registrar, examination, transcript and progression systems | Authoritative, versioned, auditable student record ledger |
| Enterprise operations | ERPNext, Frappe Education and ERP patterns | Integrated finance, procurement, HR, inventory and institutional administration |
| Identity and trust | OIDC/OAuth concepts, NIST Zero Trust, OWASP guidance | ULMS identity, MFA, tenant-aware authorization, workload identity and policy evaluation |
| Data platform | MongoDB document modelling, replica sets, transactions, indexes and migrations | Native persistence contracts, tenant isolation profiles, transactional domain writes |
| Event architecture | Transactional outbox/inbox, durable delivery, idempotency and saga patterns | ULMS-owned event fabric and workflow orchestration |
| Integration | Webhooks, adapters, SDKs, schema/version governance | Independent integration runtime and developer ecosystem |
| Analytics | Institutional BI, learning analytics, event modelling | Native operational and academic intelligence with privacy controls |
| Search | Full-text, faceted, vector and hybrid retrieval | Unified, tenant-authorized search and discovery |
| Credentials | Credential lifecycle, signing, verification and revocation patterns | Native credential issuer, verifier and institutional trust registry |
| Offline and devices | PWA, IndexedDB, Service Workers, background sync | Durable local operation, conflict policy, device trust and revocation |
| Infrastructure | Cloud hosting, self-hosting, infrastructure as code, deployment pipelines | MAC-managed provider-neutral deployment and recovery |
| Security engineering | OWASP, NIST, secure SDLC, policy-as-code | Continuous threat controls, audit, supply-chain and runtime security |
| Observability | OpenTelemetry traces, metrics and logs | Platform telemetry, tenant-aware diagnostics and alerting |
| Accessibility | WCAG 2.2, keyboard and assistive-technology testing | Accessible UI acceptance across all institutional workspaces |

### Research conclusions that affect implementation

1. Prefer a modular core with explicit module contracts and upgrade-safe extension points. Avoid both a tightly coupled monolith and premature fragmentation into many independently operated services.
2. Separate learner-facing course delivery, course authoring and specialist workflows where their release and access requirements differ.
3. Choose tenant data isolation per institutional risk and workload. Support shared collections with strict tenant scoping where appropriate, and isolated databases or clusters where stronger separation is required. Do not use one collection per tenant in a shared database as a default pattern.
4. Treat tenant identity as a security boundary across HTTP, workers, scheduled jobs, queues, caches, object storage, analytics and search.
5. For multi-document business invariants, use replica-set transaction boundaries with explicit retry, idempotency and rollback semantics. Keep external provider calls outside database transactions; coordinate them through durable workflow state and reconciliation.
6. Make audit, outbox, idempotency and correlation first-class domain infrastructure rather than optional module features.
7. Design native interoperability formats and adapters as optional edge capabilities. Standards such as LTI, QTI, Caliper, CASE, Edu-API and Open Badges may inform compatibility profiles, but core ULMS operation must not require external APIs or vendor-hosted runtimes.
8. Keep MAC as the privileged control plane and MAD as the operational visibility plane. Separate institutional administration from platform-wide infrastructure privileges.
9. Treat offline writes as durable commands with device identity, tenant binding, version checks, conflict resolution and revocation; a cached read-only screen is not offline acceptance.
10. Make portability, backups, restore drills, export formats and provider exit procedures explicit requirements for institutional sovereignty.

### Primary research sources

- Moodle architecture and plugin governance: https://docs.moodle.org/dev/Moodle_architecture
- Open edX architecture: https://docs.openedx.org/en/latest/developers/references/developer_guide/architecture.html
- Sakai project: https://www.sakailms.org/
- Frappe Education: https://docs.frappe.io/education/introduction
- MongoDB multi-tenant architecture: https://www.mongodb.com/docs/atlas/build-multi-tenant-arch/
- MongoDB transactions: https://www.mongodb.com/docs/manual/core/transactions/
- OWASP Multi-Tenant Security: https://cheatsheetseries.owasp.org/cheatsheets/Multi_Tenant_Security_Cheat_Sheet.html
- OWASP Zero Trust: https://cheatsheetseries.owasp.org/cheatsheets/Zero_Trust_Architecture_Cheat_Sheet.html
- OpenTelemetry: https://opentelemetry.io/docs/what-is-opentelemetry/
- WCAG 2.2: https://www.w3.org/TR/WCAG22/

### Research boundary

These are comparative research findings and architectural recommendations, not claims that ULMS has implemented or certified every capability. AIMS and ACMIS must be evaluated against the user's intended institutional workflows and available evidence; do not infer their exact product capabilities from the acronyms alone.


### Latest research-branch checkpoint — supersedes older PR-head snapshots

- Primary PR #1073 latest research commit: f28aa9473f0e180df119a6dad518f6b5dc3e2a80.
- Companion PR #365 latest research commit: 281220b0efdc850c4fb6d7226c23f94e4eb93f59.
- The latest exact-head checks for both research commits were still running or queued at the last poll. Earlier successful checks on older commit heads do not validate these newer commits.
- Latest open PR search returned 71 open drafts in developulms/ulms and 10 open drafts in helloinnovators4/ulms. Search results are point-in-time snapshots and must be refreshed before merge decisions.


## Session delta — live repository follow-up, 24 December 2026 (12:25 UTC)

This section supersedes earlier open-PR counts and workflow observations above where they conflict.

### Live programme and repositories
- Canonical catalogue remains 91 atomic modules across 16 workstreams: 91 In progress, 0 Planned, 0 fully implemented and verified. This is a tracking state, not a completion claim.
- Current open PR search returned 71 open PRs in developulms/ulms and 10 in helloinnovators4/ulms. They are primarily draft increments; do not merge on existence or stale CI alone.
- Three partial increments are merged on primary mainline: PLT-001 tenant-membership claim hardening (#1085), COM-005 in-app preference enforcement (#1088), and ANA-002 analytics input/sensitive-field hardening (#1090). None completes its module.
- Research PR #1073 (primary) and #365 (companion) remain draft/unmerged; their observed exact-head CI checks passed at this checkpoint.

### Parallel implementation updates
- Primary OPS-001: PR #721 head `7c46ea20959b8d5ec6fe2b6de5f4fec6864a85fd` adds strict own-descriptor snapshots for job envelopes and JSON payloads, rejects accessors/inherited/symbol/hidden fields, sparse/extended arrays and hostile proxy reflection, freezes the accepted snapshot, bounds payload size/depth and retry policy, and adds adversarial tests. Typecheck and build passed; test step failed in the web test suite with Vite dependency-scan errors reporting that the server was restarting/closed while resolving existing GradebookWorkspace contract imports. CodeQL, governance and dependency review passed. This failure is not attributed to the OPS policy without evidence; failed workflow jobs were rerun for diagnosis. PR remains draft and OPS-001 is incomplete: durable MongoDB job state, tenant/idempotency indexes, lease/heartbeat execution, authorized handlers, retry/dead-letter lifecycle and replica-set crash/concurrency acceptance remain open.
- Companion COM-003: PR #363 head `38edd24b7deb3d8a8bb82810d993a22e4149b78b` adds adversarial tests for proxy descriptor and prototype-inspection traps; it verifies authorization and persistence are not reached after failed reflection. Exact-head companion CI was queued/in progress at the last observation. PR remains draft and notification delivery lifecycle/provider adapters/receipt/retry acceptance remain open.
- Primary FIN-002 PR #1096 and LIB-003 PR #1097 remain separate strict-input hardening increments. Their code changes are not equivalent to durable finance posting or full circulation lifecycle acceptance.

### Architecture and sovereignty research reinforcement
- Current MongoDB guidance supports selecting tenant isolation by workload and risk: shared collections with strict tenant filtering for many structurally similar tenants; separate databases for smaller or more varied populations requiring stronger isolation; avoid collection-per-tenant as the default. Source: https://www.mongodb.com/docs/atlas/build-multi-tenant-arch/ and https://www.mongodb.com/docs/v8.0/core/moveable-collections/multi-tenant/
- Comparative university software engineering research highlights source-code inspectability, institutional ownership, local rule adaptability, auditability and internal operational capacity as important procurement/build considerations. Source: https://www.mdpi.com/2079-8954/14/8/992
- Open edX's current project description documents a modular monolith with independently deployable applications and React micro-frontends. This is a decomposition reference only; ULMS must keep its own runtime, domain contracts and data authority. Source: https://github.com/edx/edx-platform

### Acceptance boundary
All changes described here are partial implementation increments. No claim is made that any of the 91 modules is fully accepted, that the two source trees are identical, or that production deployment has occurred. Update module status only against exact-head CI and module-specific authenticated, tenant-isolation, persistence, browser and operational evidence.


## Follow-up delivery checkpoint — 24 December 2026

### Additional finance policy hardening
- Primary FIN-002 PR #1096 has a new exact head `80029f03a5e4e5f37858c6673464fa93e2dabdf5`.
- The append-only student-ledger policy now explicitly rejects using a non-reversal source type to reverse an existing entry. Regression tests cover reversal misuse, hostile Proxy prototype traps and property-descriptor traps.
- This is still a pure policy increment. It does not replace trusted tenant identity, authorization, durable idempotency, MongoDB transaction persistence, concurrency control, reconciliation or finance module acceptance.
- Exact-head CI for the new commit has been queued; no pass is claimed yet.

### Updated exact-head verification
- Companion COM-003 PR #363, commit `38edd24b7deb3d8a8bb82810d993a22e4149b78b`: CodeQL, static analysis, dependency audit, canonical-register verification, unit verification and replica-set jobs all reported success at the latest poll. PR remains draft and module incomplete.
- Primary OPS-001 PR #721, commit `7c46ea20959b8d5ec6fe2b6de5f4fec6864a85fd`: both workspace install/typecheck/build jobs failed on the latest completed rerun; CodeQL, governance and dependency review succeeded. A later exact-head run for the subsequent FIN-002 commit is separate and queued. OPS-001 must not be merged until the failure is diagnosed and a clean exact-head run passes.

### Current repository snapshot
- Latest open PR search returned 71 open primary PRs and 10 open companion PRs. All returned delivery/research PRs in these searches were drafts.
- Merged primary partial increments remain PLT-001 (#1085), COM-005 (#1088) and ANA-002 (#1090). They do not complete their respective modules.
- Canonical module status remains 91 in progress, 0 planned, 0 fully verified. This is a programme tracking classification only.

### Architectural research remains in force
ULMS remains an independent university technology ecosystem. External standards, vendors and open-source projects inform interoperability and design research, but native ULMS operation must not require them. Preserve institutional data sovereignty, configurable tenant isolation tiers, workload identity, durable workflows, auditability, provider portability, accessibility, offline operation and tested disaster recovery.


## Global research expansion — institutional data autonomy and reusable university architecture (24 December 2026)

### New research evidence
- **University data autonomy in the Netherlands (2026):** peer-reviewed research based on literature and interviews with Dutch university CIOs frames digital autonomy as a combination of data-governance, legal and philosophical strategies. For ULMS this reinforces that sovereignty is not achieved merely by self-hosting: tenant data control, jurisdictional/legal controls, portability, operational alternatives and explicit governance must be designed together. Source: https://research.rug.nl/en/publications/enacting-data-autonomy-strategies-the-case-of-universities-in-the/ (DOI 10.21827/yoda.2026.43823).
- **In-house university systems and reusable design decisions (2026):** a study of deployed university systems identifies recurring workflow patterns—data input, confirmation, notification and record keeping—and the value of making reusable design decisions explicit so systems can evolve across staff changes. ULMS should encode these as reusable workflow primitives, domain events, audit evidence and documented decision policies rather than duplicate bespoke flows in every module. Source: https://www.computer.org/csdl/proceedings-article/iisa/2026/11705504/2kbuvWc9ljq.
- **Higher Education Reference Model (HERM):** a capability reference can help ensure that an ecosystem spans teaching, research, administration, student services, finance, estates and governance. Use it as a completeness cross-check, not as a prescriptive vendor integration or a substitute for ULMS's own module catalogue. Source: https://enterprise-architecture.org/herm-higher-education-reference-models-in-essential/.
- **Higher-education ERP implementation research (2026):** implementation success depends on stakeholder participation, institutional workflow fit, training, change management, resource allocation and sustained leadership. ULMS therefore needs role-based workflow discovery, configurable institutional policies, accessibility and operational training alongside code. Source: https://link.springer.com/article/10.1007/s10257-026-00734-9.

### Architecture consequences for ULMS
1. Treat institutional sovereignty as a lifecycle property: data export, migration, independent backup/restore, key custody, audit access, deployment portability, jurisdiction and provider exit all need testable controls.
2. Maintain a university capability map in addition to the 91 atomic software modules. The 91-module register tracks implementation units; a capability map checks institutional completeness and prevents gaps outside the current inventory.
3. Model workflows with explicit state transitions, human approval points, delegated system actions, notifications, durable records and audit evidence. Keep policy decisions inspectable and versioned.
4. Make institutional variation configurable through governed policies and versioned settings; do not hard-code a single university's academic calendar, grading rules, organizational hierarchy, fee model or approval chain.
5. Include stakeholder and operational readiness in acceptance: user roles, support, training, accessibility, change management and delegated authority are part of production readiness.

### Technical research confirmations
- MongoDB multi-tenancy strategy depends on tenant count, workload uniformity, scaling and isolation requirements. Shared collections require application-enforced tenant predicates on every operation; separate databases/clusters can be appropriate for stricter isolation. Avoid one collection per tenant as a default. Source: https://www.mongodb.com/docs/atlas/build-multi-tenant-arch/.
- Multi-document transactions provide atomic commit/rollback for invariants that span documents and collections; use them deliberately for accounting, academic publication and transactional audit/outbox state. Source: https://www.mongodb.com/docs/manual/core/transactions/.
- MongoDB's movable-collections model (MongoDB 8.0+) provides additional options for distributing tenant workloads where a tenant-per-database layout is appropriate. Source: https://www.mongodb.com/docs/manual/core/moveable-collections/multi-tenant/.
- Browser offline persistence must account for origin-scoped storage, quota and eviction. Local persistence is not an authorization boundary; only explicitly classified data should be cached, and server-side authorization remains authoritative. Source: https://web.dev/learn/pwa/offline-data.

### Research-to-delivery traceability
- OFF-002 now applies own-data-property scope snapshots and hostile-object rejection before using tenant/subject values in IndexedDB keys and operations.
- The remaining OFF-002 acceptance gates remain browser integration, cross-browser quota/upgrade behavior, explicit domain adapters, logout/tenant-switch cleanup and online revalidation.
- These research findings do not alter the canonical 91-module count or promote any module to complete.


## Delivery checkpoint — OFF-002 scoped expiry lifecycle (24 December 2026)

### New implementation increment
Primary repository OFF-002 PR #724 now additionally implements:
- `purgeExpired(scope)`, which scans and deletes expired records only inside the verified tenant/subject IndexedDB partition, in a read-write transaction.
- Listing approved offline data triggers cleanup for that same scope before returning unexpired records.
- Expiry metadata fails closed: invalid/non-safe-integer expiry or clock values are treated as expired rather than being accepted as indefinitely valid.
- Deterministic unit tests cover expiry boundaries and invalid timestamp metadata.
- PR description and OFF-002 acceptance documentation now describe this increment and its remaining gates.

Latest implementation commit at this checkpoint: `f0989d79580c51ca2ef1d68d084cc60c3ba1164e`. Exact-head CI has been queued; no pass is claimed yet. OFF-002 remains in progress. Browser IndexedDB integration, quota/eviction and upgrade recovery, explicit domain adapters, logout/tenant-switch wiring, online revalidation and synchronization remain outstanding.

### Research traceability additions
The implementation reflects current OWASP guidance that tenant isolation must cover caches and asynchronous work as well as HTTP/database reads, and that tenant scope must derive from verified identity rather than client-supplied values. MongoDB's official transaction guidance supports atomic multi-document operations for cross-record invariants; its tenant architecture guidance says isolation strategy should depend on scale, workload and security requirements. Higher-education capability models should complement—not replace—the ULMS 91-module register.

Sources:
- OWASP Multi-Tenant Security Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Multi_Tenant_Security_Cheat_Sheet.html
- MongoDB multi-tenant architecture: https://www.mongodb.com/docs/atlas/build-multi-tenant-arch/
- MongoDB transactions: https://www.mongodb.com/docs/manual/core/transactions/
- MongoDB movable collections: https://www.mongodb.com/docs/manual/core/moveable-collections/multi-tenant/
- UCISA Higher Education Reference Models: https://www.ucisa.ac.uk/Communities/Enterprise-Architecture/HERM
- W3C WCAG 2.2: https://www.w3.org/TR/WCAG22/

No module status is promoted by this documentation update. The 91-module inventory remains a tracking baseline; each module needs its own implementation and acceptance evidence.


## Global research update — 24 December 2026 (additional peer-reviewed and sector evidence)

### 1. University digital autonomy and source-code governance
A 2026 Dutch university study frames digital autonomy as a combination of data-governance, legal and philosophical strategies, not simply hosting data in a local data centre. The design implication for ULMS is to document institutional control over data, keys, processing purposes, source code, contractual exit, and operational decision rights. Source: Gstrein, Campbell-Verduyn and Stolk, *Enacting Data Autonomy Strategies: The case of universities in the Netherlands*, Yearbook on Data Autonomy (2026), DOI 10.21827/yoda.2026.43823: https://research.rug.nl/en/publications/enacting-data-autonomy-strategies-the-case-of-universities-in/.

A 2026 European university case study on embedded in-house administrative software reports benefits from institutional source-code access, rapid adaptation to local regulatory workflows, readable implementation and integrated architecture. It also warns that in-house ownership creates continuity risks if knowledge is concentrated in one developer. ULMS implications: readable code, institutional repository ownership, decision records, reproducible deployment, backup/restore drills, multiple maintainers, onboarding exercises and operational handover are acceptance requirements—not optional documentation. Source: López-Nores et al., *Rethinking Administrative Software Procurement in Medium-Sized Universities*, Systems 14(8), 992 (14 August 2026): https://www.mdpi.com/2079-8954/14/8/992.

### 2. Whole-of-university capability architecture
CAUDIT's Higher Education Reference Models v3.2.0 provide business capability, data, application and technology reference architectures; the announced next major version is intended to add a service reference model. ULMS should use HERM as a gap-discovery and stakeholder vocabulary tool, then map capabilities into ULMS-native modules and institutional configuration. HERM is not a replacement for the 91-module register and must not become a required external runtime. Source: https://www.caudit.edu.au/communities/caudit-higher-education-reference-models.

### 3. ERP implementation and institutional governance
A 2026 study of German higher-education ERP adoption identifies team composition/resources, change management, process fit, continuous training/support and sustained leadership commitment as recurring adoption factors. It also highlights tensions between standardized workflows and decentralized academic autonomy. ULMS implications: module acceptance must include process-owner validation, faculty/department-level configuration boundaries, role-specific training and change management; avoid hardcoding one institution's workflow as universal. Source: https://link.springer.com/article/10.1007/s10257-026-00734-9.

EDUCAUSE's service-layering argument supports a governance model between total centralization and uncontrolled decentralization: shared institutional services can coexist with bounded local unit autonomy. ULMS implication: tenant-wide platform policy and common identity/audit foundations, with institution/faculty/department-scoped workflows and delegated administration. Source: https://www.educause.edu/research-and-publications/books/tower-and-cloud/beyond-false-dichotomy-centralized-and-decentralized-it-deployment.

### 4. Dutch collective digital autonomy
Utrecht University's Institutions for Open Societies think paper proposes collective digital autonomy through shared governance, coordinated priorities, independent identity management, user-centred alternatives and controlled infrastructure. ULMS implications: maintain a vendor-neutral architecture, independent IAM and portability, but permit institutions to cooperate on reusable components and shared service layers without surrendering data or policy ownership. Source: https://www.uu.nl/sites/default/files/IOS%20Think%20Paper%207%20EN%20mobile.pdf.

### Research-to-delivery controls
- Add maintainability/knowledge-transfer checks to every major module's definition of done.
- Add a capability-gap review against HERM, but retain ULMS's own module taxonomy and acceptance authority.
- Add institutional and local-unit workflow configuration boundaries to academic, finance, HR and research modules.
- Require explicit process-owner, training and change-management evidence for major lifecycle releases.
- Preserve independent identity, source-code, data-export, key-custody, backup and recovery controls.
- No external standards, reference model, SaaS provider or API becomes a runtime prerequisite for core ULMS operation.

These are research recommendations; they do not imply that the corresponding product capabilities have already been implemented or accepted.


## Global research update — 24 December 2026 (capability modelling, tenant security and offline engineering)

### 1. Whole-university capability discovery
The University of Edinburgh's enterprise-architecture guidance describes capability modelling as an organisation-neutral view of what a university must be able to do, including curriculum design, student recruitment/enrolment, teaching, assessment, degree conferral and student wellbeing. This supports a crucial ULMS rule: the 91-module register is a delivery decomposition, not the entire institutional capability universe. Map each capability to processes, data, applications, owners and modules; explicitly review research, estates, advancement, legal, wellbeing and campus operations for omissions. Source: https://information-services.ed.ac.uk/enterprise-architecture/how-help/capability-modelling.

CAUDIT's Higher Education Reference Models provide business, data, application and technology reference models, with v3.2.0 as the latest listed release and a v4 development direction that includes a service reference model. Use these as discovery vocabulary and a gap-check, not as ULMS runtime dependencies or a substitute for ULMS's own module taxonomy. Source: https://www.caudit.edu.au/communities/caudit-higher-education-reference-models.

### 2. Multi-tenant security and asynchronous execution
The OWASP Multi-Tenant Security Cheat Sheet makes tenant isolation an end-to-end property: verified identity must determine tenant context; the context must be carried through APIs, databases, caches, storage, asynchronous jobs, resource limits and audit; and cross-tenant operations require explicit privileged identities. It also recommends tenant-aware queue and concurrency controls, revalidation of delayed work and scoped idempotency/retry/dead-letter state. This directly informs PLT-001, IAM, OPS-001, MAC, storage and analytics acceptance tests. Source: https://cheatsheetseries.owasp.org/cheatsheets/Multi_Tenant_Security_Cheat_Sheet.html.

MongoDB's official transaction guidance confirms multi-document ACID transactions for invariants that span multiple documents and collections on replica sets and sharded clusters. ULMS should use transactions selectively for atomic state transitions, not as a substitute for idempotent workflows, external-side-effect reconciliation or durable outbox processing. Source: https://www.mongodb.com/docs/manual/core/transactions/.

### 3. Offline-first product engineering
web.dev's PWA guidance distinguishes IndexedDB for structured records and blobs from Cache Storage for request/response resources. ULMS should preserve that separation: explicitly approved domain records in scoped IndexedDB stores; static app-shell assets in Cache Storage; no broad API-response caching; and explicit lifecycle rules for expiry, quota, eviction, tenant switching and logout. Source: https://web.dev/learn/pwa/offline-data.

### 4. ERP implementation and adoption
The University of Michigan's university ERP implementation guide describes strategy, readiness, governance, process definition, data migration, risk management, training, go-live and post-launch support as connected phases. The 2026 German HE ERP study adds evidence on team composition, process fit, change management, training/support and leadership commitment. ULMS acceptance must therefore include institutional process owners, data migration rehearsal, user training, operational support and measured adoption—not just API and UI tests. Sources: https://erp.umich.edu/files/ERP-Implementation-A-Guide-for-Universities.pdf and https://link.springer.com/article/10.1007/s10257-026-00734-9.

### Delivery implications added to the ULMS programme
- Build a capability-to-module crosswalk and record capability owner, data domains, process boundaries, application support and acceptance evidence.
- Add tenant-context propagation tests for queues, retries, dead-letter access, cache keys, object storage and scheduled jobs—not only HTTP controllers.
- Define explicit global, tenant-scoped and privileged cross-tenant job classes; delayed jobs must re-check current authorization where appropriate.
- Keep offline data storage, static asset caching and server synchronization as separate security and lifecycle concerns.
- Extend acceptance plans to include data migration, role-specific training, support readiness, institutional process-owner sign-off and post-launch monitoring.

These research-derived controls expand the programme's gap analysis; they do not imply that these capabilities are already implemented or accepted.


## Implementation checkpoint — REC-005 transcript input integrity (24 December 2026)

The development repository has a new draft implementation PR, [#1098](https://github.com/developulms/ulms/pull/1098), for REC-005. Code and focused tests now:
- copy approved own enumerable data properties into fresh snapshots before validation;
- avoid caller-owned property reads after descriptor inspection;
- reject sparse, accessor-backed, symbol/decorated or otherwise unsupported record arrays;
- fail closed on hostile proxy reflection; and
- prove that post-validation caller mutation cannot change the immutable transcript snapshot.

This is a security/input-integrity increment only. It does not provide transactional transcript persistence, issuer authorization or digital signing, revocation/reissue, official transcript rendering, registrar/student workspaces or full replica-set/browser acceptance. SHA-256 is a deterministic integrity checksum, not a signature. REC-005 remains In Progress and Not verified.

Repository parity: the companion mainline has no records/transcript domain directory or equivalent transcript snapshot implementation verified in its apps/api/src tree. The change is therefore recorded as primary-only; do not copy the code into the companion backend until its domain model, dependency structure and test conventions are mapped. Both repositories retain the same REC-005 scope and acceptance gaps.


## Incremental research and engineering audit — 24 December 2026, 12:50 UTC

### New source-backed conclusions
- Dutch university digital autonomy research (published 9 October 2026) argues that university autonomy under hyperscaler dependence requires intertwined data-governance, legal and philosophical strategies. ULMS implications: institutional data custody, export/exit plans, explicit contractual boundaries, source-code governance and the ability to operate across infrastructure providers. Source: https://research.rug.nl/en/publications/enacting-data-autonomy-strategies-the-case-of-universities-in-the/ (DOI: 10.21827/yoda.2026.43823).
- CAUDIT's Higher Education Reference Models provide a whole-institution vocabulary across business, data, application and technology architecture. ULMS should use HERM as a capability-gap crosswalk, not as an imported runtime or a replacement for the 91-module register. Source: https://www.caudit.edu.au/communities/caudit-higher-education-reference-models.
- OWASP's current multi-tenant guidance explicitly covers tenant-aware asynchronous work, per-tenant idempotency/retry/dead-letter state, resource limits, storage isolation, audit, offboarding and tenant-scoped restore. This reinforces the need to test the full job and recovery lifecycle, not only HTTP middleware. Source: https://cheatsheetseries.owasp.org/cheatsheets/Multi_Tenant_Security_Cheat_Sheet.html.
- MongoDB documents multi-document ACID transactions on replica sets and sharded clusters, while cautioning that transaction overhead makes good data modelling important. ULMS should reserve transactions for cross-document invariants and retain durable idempotency/outbox patterns for asynchronous side effects. Sources: https://www.mongodb.com/docs/manual/core/transactions/ and https://www.mongodb.com/docs/manual/core/transactions-production-consideration/.
- web.dev distinguishes Cache Storage for URL-addressed network resources from IndexedDB for structured application data. This supports separate ULMS PWA asset caching and tenant/user-bound offline data stores, with explicit storage quota and lifecycle handling. Source: https://web.dev/learn/pwa/offline-data.

### New implementation evidence and findings
- PR #1099 (PPL-003) adds descriptor-based snapshots for academic responsibility assignments, rejects hidden/accessor fields and decorated/sparse arrays, and fails closed on hostile Proxy reflection. It is an input-boundary hardening increment only; persistence, tenant binding, overlap concurrency protection, APIs, approval, audit/outbox and acceptance remain open. PR: https://github.com/developulms/ulms/pull/1099.
- PR #1098 (REC-005) now snapshots transcript input records and arrays before validation and includes hostile Proxy/mutation regression coverage. Its first CI run found one legacy diagnostic assertion mismatch; the diagnostic compatibility correction is committed at 9e250d546d82d52dde95058c8792f5bd4396bebf. Latest exact-head CI is still running; do not mark accepted until it passes.
- PR #721 (OPS-001) exact-head CI, CodeQL, dependency review and governance have passed on 88a61229574e1a7853df7def16a1f53d5a406c34. This remains a partial policy increment; durable worker lifecycle and replica-set crash/concurrency acceptance remain open.
- PR #1096 (FIN-002) and PR #1097 (LIB-003) have all five observed exact-head workflows passing on their current heads; both remain draft/unmerged partial increments.
- OFF-002 branch catalogue corrections exist, but no successful exact-head run for the corrected head has been observed in this audit window.
- PPL-003, REC-005, OPS-001, FIN-002, LIB-003 and OFF-002 remain In progress; none is declared module-complete by these increments.

### Governance note
These research sources inform ULMS design and acceptance. They do not authorize a claim of production readiness, full module completion, institutional deployment or live database acceptance. Keep the primary and companion repository documentation aligned while respecting their distinct source layouts.


## Live dual-repository evidence checkpoint — 24 December 2026 (15:55 UTC+03:00)

### Canonical programme status

The current development mainline catalogue `docs/modules/catalog.md` is the status authority: 91 unique atomic modules; 91 In progress; 0 Planned; 0 fully implemented and verified; 0 production-accepted. The 91 In progress labels represent active or partial delivery, not completion. Historical snapshots such as 12 In progress / 79 Planned and 26 / 65 are superseded and must not be presented as current.

The 16 product workstreams are: Platform and tenant foundations; Identity and access management; Academic administration; Learning operations; Grades and academic records; Student, staff and faculty; Finance and payments; Library services; Communication and notices; Master Admin Console (MAC); Master Admin Dashboard (MAD); Integration and orchestration; Developer ecosystem; Offline and device services; Operations and deployment; Reporting, search and data insights. Repository-foundation engineering is tracked separately and is not an extra product module.

### What the current source evidence supports

- **Platform and tenancy:** trusted request/async tenant-context foundations, tenant-scoped organization hierarchy lifecycle and concurrency controls exist. Full identity-provider binding, comprehensive tenant-negative HTTP tests, provisioning saga and live acceptance remain incomplete.
- **Identity and security:** browser OIDC Authorization Code + PKCE, token verification/session foundations, RBAC/ABAC evaluators, privileged MFA/approval policy foundations, audit-envelope and secret-reference policies exist. Production IdP provisioning, complete lifecycle/recovery, durable privileged workflows, full route coverage and independent security acceptance remain open.
- **Academic and learning:** academic calendar/term lifecycle, policy pinning, revision history, guarded restore/cancellation, course/curriculum/offering foundations, admissions/enrolment slices, learning course-space, assignments, assessment and gradebook slices exist. Cross-domain dependency automation, complete teaching/assessment lifecycle, full browser/replica-set acceptance and production operation remain open.
- **Records and people:** grade moderation/release/result snapshots, student/staff profile slices and transcript integrity policy foundations exist. Complete institutional records, credential issuance/revocation, remaining people lifecycle and end-to-end acceptance remain open.
- **Finance and library:** finance fee/journal/refund/reconciliation policies and library catalogue/circulation/holds/fines policies exist in part. Durable transactional posting, idempotency, inventory/copy reservation, atomic queue/concurrency handling, API/UI integration and acceptance remain incomplete.
- **Communications:** notification inbox/preferences and announcement policy/contract slices exist. Announcement publishing parity, external delivery adapters, scheduling, retries and complete end-to-end workflows remain open.
- **MAC/MAD and operations:** privileged command/configuration/demo-data policy foundations and API-instance health/aggregate metric policy slices exist. Tenant lifecycle orchestration, secret-safe configuration control plane, provider synchronization, fleet telemetry, alerts, deployment workers and full acceptance remain open.
- **Integrations, developer, offline and analytics:** provider/webhook/outbox/SDK/device/sync/search/report policy foundations are present in selected areas. Runtime connectors, durable workers, production transport, full offline conflict/revocation lifecycle, ingestion/query services and complete user workflows remain open.

### Repository topology and parity boundary

The repositories are both public, writable and use `main`, but they are not identical source trees. The primary repository uses `apps/api/src` for its API/security implementation; the companion repository uses `services/api/src` for its current domain API implementation. This mapping was directly checked against file existence on 24 December 2026. The current tracked-tree audit recorded 1,196 files in the primary and 517 in the companion. The 91-row catalogue and frontend module-data mirror have been synchronized, but this proves catalogue/data parity only—not source, runtime, configuration, migration, deployment or live-data parity. Map modules by capability and contract; do not copy paths blindly or invent missing companion implementations.

The latest observed mainline commits at this checkpoint were primary `0726638770c307065d8b3e137926e2c4da7f57d2` and companion `637022ba51b5daeda7af2dc32e3f5b12b8db89c9`. Both repositories contain the 24 December global architecture/security research refresh.

### Exact-head validation evidence

Companion PR #1096 (FIN-002 input-boundary hardening), exact head `3a2f299aecc8fbd49f98a7e1197ab16c50eaa28a`, was independently checked against all five required workflows: ULMS CI, CodeQL, API container, dependency review and repository governance; each returned completed/success. PR #1096 remains draft and unmerged. This is a hardened policy boundary, not a complete ledger, payment or finance module.

LIB-003 PR #1097 is still recorded by the current catalogue as in progress, with dependency review and repository governance passed while ULMS CI, CodeQL and API-container checks were still running at the catalogue's last recorded exact-head observation. Its current head must be rechecked before changing that status.

### Global research translated into ULMS-owned architecture

Research crosswalks now include UCISA HERM for whole-university capability completeness; Open edX's modular deployment model as an architectural comparison only; OWASP multi-tenant threat guidance; IETF RFC 9700 OAuth security; NIST SP 1800-35 zero-trust patterns; MongoDB replica-set transactions and Change Streams; OpenTelemetry's vendor-neutral telemetry model; WCAG 2.2; W3C Verifiable Credentials v2.0; 1EdTech Open Badges 3.0 portability; and public Uganda AIMS/ACMIS audit/transition evidence. These are research inputs and optional interoperability benchmarks, not ULMS runtime dependencies. ULMS must own its core implementations, schemas, policies, persistence, services and operations; any compatibility adapter is optional, replaceable and isolated.

### Delivery gates retained

A module is not complete because a route, screen, policy helper, migration, scaffold, unit test or green CI exists. Completion requires the module's actual lifecycle, trusted identity and tenant binding, server-side authorization, durable persistence/transactions/idempotency, audit/outbox, failure and concurrency handling, accessible responsive UI, tests, documentation and deployment evidence. Production acceptance additionally requires live authenticated tenant journeys, replica-set and cross-tenant tests, operational telemetry, recovery/rollback and verified deployment. Keep work parallel across independent slices, but serialize shared migrations and dependencies; never merge draft stacks or claim parity without checking exact source paths and heads.


## Late 24 December 2026 verification and additional hardening

### Corrected repository path mapping

A direct file-existence check corrected an earlier path assignment: the primary repository `helloinnovators4/ulms` contains the current security documentation under `apps/api/src`; the companion `developulms/ulms` contains the current domain implementation under `services/api/src`. The inverse paths tested returned 404. Treat these as repository-specific layouts and verify each path before parity changes. The two repositories remain different trees; a capability map, not a path-copy operation, is the parity mechanism.

### Additional hostile-input fixes applied to companion PR branches

A review of six draft hardening PRs found an edge case: calling `Array.isArray()` on a revoked JavaScript Proxy throws before the existing reflection-error guard. That can escape the intended domain validation exception boundary. The following draft branches now catch this inspection failure and include regression tests using revoked proxies:

- PR #1093 — announcement lifecycle record snapshot.
- PR #1094 — staff profile record snapshot.
- PR #1095 — student profile command snapshot.
- PR #1096 — student ledger command snapshot.
- PR #1097 — library circulation command snapshot.
- PR #1099 — responsibility assignment record and array snapshots.

PR #1098 (transcript snapshot) already performs the `Array.isArray()` inspection inside its guarded block and was not changed for this issue. These updates are pushed to their existing draft branches. Exact-head workflows are queued or running on several branches; no draft was promoted or merged. Do not treat these security hardening changes as module completion. The fix is limited to fail-closed validation of hostile runtime inputs and regression coverage.

### AIMS / ACMIS research: institutional ownership and transition risk

The Uganda Office of the Auditor General's public AIMS audit reports contested source-code intellectual-property ownership and uncertainty about whether the ministry or participating universities own the system. This is a material governance lesson for ULMS: contracts must explicitly define source-code ownership, modification rights, deployment rights, data custody, escrow/continuity, vendor exit, independent operation and recovery before institutional adoption. ULMS must preserve institutional sovereignty and explicit ULMS source/IP governance rather than assume that a system's public rollout means universities control its technology. Source: https://www.oag.go.ug/storage/reports/EDU_FIIT_PJCT_2020_21_1656574371.pdf

Busitema University's FY2023/24 annual report documents a transition effort from AIMS to ACMIS, including infrastructure preparation, technical committee participation, role creation and data migration planning. This supports a separate migration/transition workstream in ULMS research: source data inventory, semantic mapping, reconciliation, identity matching, validation, cutover, rollback and post-migration audit. It does not establish that ACMIS is fully operational at every institution. Source: https://busitema.ac.ug/sites/default/files/downloads/Busitema%20Report%20s3.pdf

### Refreshed standards and research references

- UCISA/CAUDIT/EDUCAUSE/EUNIS Higher Education Reference Models (HERM) 2.6.1: whole-institution capability and data vocabulary; use as a completeness crosswalk, not as ULMS runtime dependency. https://www.ucisa.ac.uk/communities/enterprise-architecture/herm/
- OWASP Multi-Tenant Application Security: server-verified tenant context, cross-tenant authorization, async job propagation, resource controls, storage boundaries, offboarding and audit. https://cheatsheetseries.owasp.org/cheatsheets/Multi_Tenant_Security_Cheat_Sheet.html
- OWASP OAuth 2.0 and Zero Trust guidance: secure authorization flows, audience/scope validation and per-resource least-privilege decisions. https://cheatsheetseries.owasp.org/cheatsheets/OAuth2_Cheat_Sheet.html and https://cheatsheetseries.owasp.org/cheatsheets/Zero_Trust_Architecture_Cheat_Sheet.html
- MongoDB multi-document transactions and Change Streams: use transactions for cross-document invariants and outbox persistence; Change Streams are available on replica sets and sharded clusters and report majority-committed changes. https://www.mongodb.com/docs/manual/core/transactions/ and https://www.mongodb.com/docs/manual/changestreams/
- WCAG 2.2 is a W3C Recommendation (12 December 2024) and remains the frontend accessibility acceptance baseline. https://www.w3.org/TR/wcag/
- Open Badges 3.0 (Final Release, document version 1.4.5, 29 June 2026) aligns credential assertions with W3C Verifiable Credentials Data Model 2.0. Use only as a portability/conformance target around ULMS-owned credential issuance and verification. https://1edtech.github.io/openbadges-specification/ob_v3p0.html
- 1EdTech's implementation guide clarifies that Open Badges/CLR credential types sit above the generic VC envelope. ULMS should keep credential type schemas and institutional issuance policy as first-class owned capabilities. https://standards.1edtech.org/open-badges/guides/standards/v3p0/impl

### Updated delivery rule

For security-sensitive parsers and domain commands, tests must include revoked proxies as well as throwing `get`, `ownKeys`, `getPrototypeOf`, and `getOwnPropertyDescriptor` traps, accessor properties, inherited/symbol/non-enumerable keys, sparse arrays, post-validation mutation, and boundary values. The public API must return controlled client errors rather than leak raw reflection exceptions. Exact-head CI, CodeQL, dependency review, API-container and governance checks remain required before merge.


### Exact-head check status after revoked-Proxy regression updates — 24 December 2026

- PPL-003 PR #1099 head `98bd1e8524551566f35d257af5125674096d080d`: ULMS CI, CodeQL, API container, dependency review and repository governance all completed successfully. It remains a draft and has not been merged.
- FIN-002 PR #1096 head `1aafa4c6f2e6c59fceca0f1c09f355d57c1a75d2`: CodeQL, API container, dependency review and governance passed; ULMS CI was still in progress at the last check.
- LIB-003 PR #1097 head `a0c83543aa5c1218c111cc27f6a30eaa97955548`: CodeQL, API container, dependency review and governance passed; ULMS CI was still in progress at the last check.
- COM-001 PR #1093 head `9e390581e669a1795c2287037f633a4ddaf55702`: dependency review and governance passed; ULMS CI, CodeQL and API container were still in progress.
- PPL-002 PR #1094 head `e5324de09aa85c2574a3226f296e68029ff72d37`: dependency review, API container and governance passed; ULMS CI and CodeQL were still in progress.
- PPL-001 PR #1095 head `8582624eb3e6119275b1bad5b3fa95f72044c8b1`: dependency review, API container and governance passed; ULMS CI and CodeQL were still in progress.
- The two research documentation PRs #365 and #1073 were updated with this checkpoint; their required workflows were queued at the last check.

These are time-stamped observations, not permanent check states. Re-query the exact current head before merge. All six domain PRs remain draft; no draft has been merged or promoted to ready.


## 11. Live mainline reconciliation correction — 24 December 2026

- Re-fetched the canonical module catalogue from both repository default branches: `helloinnovators4/ulms:DOCS/ULMS-91-Module-Catalog.md` and `developulms/ulms:docs/modules/catalog.md`. Both returned the same blob SHA `1b96aea05539e3991d3657c74e283619b80d6883`; the catalogue records 91 unique modules, **91 In progress / 0 Planned / 0 fully implemented and verified / 0 production accepted**. Older 47/44, 45/46, 66/25 and 71/20 snapshots are historical branch checkpoints and must not be presented as current mainline counts.
- Added primary-repository PR #367, `fix(aca-006): harden admissions command input snapshots`, branch `fix/aca-admissions-input-snapshots-20261224`, exact head `eb9a55d445dd78dbf923ae9bf7326e8784561b76`. It snapshots admissions intake, application, lifecycle, withdrawal and decision inputs; rejects unknown/inherited/symbol/accessor/non-enumerable fields; fails closed on hostile/revoked proxies; and validates dense qualification-code arrays. It is a partial ACA-006 security increment, not module completion.
- The first PR CI run caught a TypeScript descriptor-typing error. The implementation was corrected and pushed to the same branch. The corrected exact-head workflows were queued at the time of this note; no passing result is claimed yet.
- A repository search did not find an equivalent admissions validation implementation in the companion default branch. Do not copy the code blindly: map the companion academic domain and add a repository-native equivalent only after confirming its route, DTO and service boundaries.
- Repository status is per-repository and per-commit. Matching catalog blob hashes establish catalogue parity only; they do not establish matching source code, frontend behavior, tests, deployment or production acceptance.


## 12. IAM authorization boundary hardening — 24 December 2026

- Primary repository PR #368 (`fix/iam-policy-hostile-object-boundary-20261224`) snapshots authorization decision inputs and persisted policy documents before evaluation.
- It rejects inherited, unknown, symbol, accessor-backed and non-enumerable fields without invoking getters; validates dense bounded arrays and scalar condition values; and fails closed on revoked proxies and hostile reflection.
- The change preserves deny-by-default, explicit deny-overrides, tenant equality and provider-failure outcomes. It does not enable tenant business routes or establish production readiness.
- Exact-head push CI was started for `18a785549d781d62eadd1977e5167759928a5896`; at documentation time the verify and MongoDB replica-set jobs were still running. No pass is claimed until both complete successfully.
- This is a separate IAM increment from ACA-006 admissions validation. Both remain draft PRs and do not change the module completion or production acceptance counts.
- A targeted code search in the companion repository did not surface a corresponding AuthorizationService implementation. Treat this as an unresolved parity investigation, not proof that no equivalent capability exists; inspect the companion domain architecture before porting.


## 13. Cross-repository workstream and verification correction — 24 December 2026

### Canonical 16-workstream order

The earlier research tables in these two repository documents use inconsistent workstream ordering. That is a documentation reconciliation defect. The following shared order is authoritative for future planning and reporting; module identity remains the canonical module ID in the 91-module catalogue, not a row number in a research table.

1. Platform and tenant foundations
2. Identity and access management
3. Academic administration
4. Learning operations
5. Grades and academic records
6. Student, staff and faculty
7. Finance and payments
8. Library services
9. Communication and notices
10. Master Admin Console (MAC)
11. Master Admin Dashboard (MAD)
12. Integration and orchestration
13. Developer ecosystem
14. Offline and device services
15. Operations and deployment
16. Reporting, search and data insights

Existing research material should be mapped to these canonical workstreams by module ID and capability. Do not silently renumber module IDs, discard earlier research, or assume a workstream table's position proves implementation.

### Latest IAM correction and CI state

- PR #368 initially failed TypeScript because the implementation referenced the shared `PolicyScalar` type without importing it. This defect was confirmed from the exact-head CI log.
- Corrected the import to use the existing exported type from `authorization.types.ts` and preserved the dense-array index regular expression.
- Latest IAM branch head is `40655cefc3b936eb0475fe52717950ea3a90941e`. New exact-head ULMS CI, CodeQL, dependency audit and repository governance runs were queued. Their results are not yet known; do not report the correction as passing until the new exact-head checks finish.
- The previous exact-head MongoDB replica-set job succeeded, including three-member replica-set initiation and transactional audit rollback. This does not substitute for the new commit's complete verification.

### Companion MAC recovery increment

- Companion PR #1084 adds a pure fail-closed MAC worker recovery policy: bounded retry/backoff, unknown-outcome reconciliation, permanent-failure dead-letter decisions, confirmed-success verification hold, ownership checks and lease-heartbeat bounds.
- It is policy plus tests only. A persistent poller, provider executor, durable retry scheduler, cancellation persistence, dead-letter store and rollback remain unimplemented. It is stacked on the privileged queue-claims PR #1078 and remains draft; no deployment or production infrastructure was touched.

### Current acceptance rule

A passing isolated policy test or CI job is evidence for that increment only. It does not complete a module. Full module acceptance still requires authenticated tenant-scoped user journeys, persistence and migrations/indexes, authorization and audit/outbox, concurrency and failure recovery, replica-set and cross-tenant negative tests, browser/accessibility tests, operational telemetry and synchronized evidence in both repositories. Production acceptance additionally requires live authenticated deployment and recovery evidence.


## 14. Live catalogue parity correction and COM-003 outbox increment — 24 December 2026

### Catalogue status is repository-specific

A fresh read of each default-branch `docs/modules/catalog.md` found 91 module rows in both repositories, but the status classifications are not identical:

- Primary `helloinnovators4/ulms`: 75 In progress, 16 Planned.
- Companion `developulms/ulms`: 91 In progress, 0 Planned.
- Both catalogues still record no whole modules as fully verified/production accepted.

The 16 status mismatches are: LRN-001, REC-005, PPL-004, PPL-005, FIN-003, FIN-006, LIB-003, LIB-004, LIB-005, MAC-001, MAC-003, MAD-001, DEV-002, OFF-003, ANA-003 and ANA-004. Module IDs and names match in the 91-row catalogue, but the status fields differ. Do not claim that the two default-branch catalogues are currently byte-identical or semantically reconciled. The current blob IDs are primary `93cff4bebfcfa09c10e1be0a6e3d14f6f5107233` and companion `1b96aea05539e3991d3657c74e283619b80d6883`.

These counts replace any older cross-repository status statement that implied both default-branch catalogues were identical. Status remains a planning classification, not a verification result. Reconciliation must inspect implementation evidence per repository and must not automatically promote all 16 statuses.

### IAM exact-head verification closed

Primary PR #368 head `40655cefc3b936eb0475fe52717950ea3a90941e` now has successful exact-head ULMS CI (including tests, build and MongoDB replica-set transactional rollback), CodeQL, dependency audit and repository governance. The missing `PolicyScalar` import was corrected before this passing run. PR remains draft and unmerged; the increment is not full IAM module acceptance.

### New COM-003 primary outbox hardening proposal

Primary PR #369, branch `fix/com-003-outbox-payload-snapshot-20261224`, adds strict descriptor-based snapshots of communications outbox envelopes and payloads, bounded JSON-only payload validation, cycle/proxy/accessor/sparse-array rejection, a 16 KiB payload cap, and adversarial regression tests. It preserves tenant-scoped persistence and audit append in the caller's transaction. Latest head at this update: `b690384e0b3a60f51021ef08f2c00e33678d7d7c`. CI and CodeQL were still running; do not claim they pass until exact-head results finish. PR #369 remains draft. External delivery, durable retries/receipts, provider adapters and operational acceptance remain open.

### Evidence discipline

Do not mark COM-003 or IAM complete based on these focused hardening increments. Module completion still requires full authenticated journeys, tenant isolation, durable processing and failure recovery, audit/outbox integrity, replica-set and cross-tenant tests, browser accessibility and operational acceptance.


## Follow-up verification — 24 December 2026, 17:01 UTC+3

This addendum supersedes earlier pending-check statements below where they conflict.

### Canonical programme status

Both default-branch canonical catalogue files were re-read and have the same blob SHA `1b96aea05539e3991d3657c74e283619b80d6883`: 91 atomic modules, 91 In progress, 0 Planned, 0 fully implemented and verified. The primary repository's older `docs/modules/catalog.md` is a historical snapshot and must not be used for current counts. The matching catalogue is not proof of source-code or runtime parity.

### Exact-head security verification

- Primary PR #367 (ACA-006 admissions input snapshots), head `eb9a55d445dd78dbf923ae9bf7326e8784561b76`: ULMS CI, MongoDB replica-set, CodeQL, dependency audit and governance passed.
- Primary PR #368 (IAM authorization input/policy snapshots), head `40655cefc3b936eb0475fe52717950ea3a90941e`: ULMS CI, MongoDB replica-set transactional rollback, CodeQL, dependency audit and governance passed.
- Primary PR #369 (COM-003 transactional notifications outbox payload snapshots), head `b690384e0b3a60f51021ef08f2c00e33678d7d7c`: ULMS CI, MongoDB replica-set transactional rollback, CodeQL, dependency audit and governance passed.
- Primary PR #370 (PLT-001 verified tenant membership input snapshots), head `c6a77270cb8be8dc697aabccd0298fc111036c39`: ULMS CI, CodeQL, dependency audit and repository governance passed.

All four remain draft and unmerged. Each is a focused increment, not a whole-module completion or production acceptance.

### Research crosswalk extension

The research crosswalk should additionally track the European Student Card Initiative / Erasmus Without Paper mobility flows, European Digital Identity Wallet / EUDI Architecture and Reference Framework, European Learning Model, Europass European Digital Credentials for Learning, and current Open Badges / Comprehensive Learner Record credential profiles. ULMS must implement its own identity, credential, student record and mobility engines; these specifications are optional exchange/conformance profiles. Do not make a wallet, identity provider, mobility network, badge issuer or hosted platform the sole authority for ULMS records.

For integrations, the native webhook boundary must authenticate exact raw-body signatures, enforce bounded timestamps and unique headers, bind tenant secrets server-side, persist idempotency/replay state durably, and only then enqueue processing. Payment settlement must be grounded in trusted provider verification, never client-supplied `verified` flags. For offline operations, server-side authorization and version checks remain mandatory on replay; local device state is not authoritative.

### Evidence and acceptance discipline

No module is marked complete or production accepted by this addendum. CI passing validates the tested commit and workflows only; it does not prove complete module scope, live provider connectivity, deployment readiness, institutional acceptance, backup restoration or disaster-recovery objectives. Continue to reconcile implementation and tests independently in both repositories.


## Exact-head verification refresh — 24 December 2026

### Primary repository
- PR #370 (PLT-001 tenant-context membership snapshots), exact head `7a18932861a0aba670f42df954d4d5aa599c84e5`: ULMS CI, CodeQL, dependency vulnerability audit and repository governance all completed successfully. The follow-up tests cover non-enumerable membership fields and extended role arrays. PR remains draft/unmerged; this is a security increment, not full tenant-isolation acceptance.
- PR #367 (ACA-006 admissions input snapshots), #368 (IAM authorization policy snapshots) and #369 (COM-003 notification outbox payload snapshots) retain their previously verified exact-head workflow results. All remain draft/unmerged and partial module increments.

### Companion repository
- PR #1096 (FIN-002 student account ledger input boundary), current exact head `1aafa4c6f2e6c59fceca0f1c09f355d57c1a75d2`: ULMS continuous integration, CodeQL, API container image, dependency review and repository governance all completed successfully. PR remains draft/unmerged; no ledger service or module completion is claimed.
- PR #1097 (LIB-003 circulation strict-record boundary), exact head `a0c83543aa5c1218c111cc27f6a30eaa97955548`: ULMS continuous integration, CodeQL, API container image, dependency review and repository governance all completed successfully. PR remains draft/unmerged; no full circulation lifecycle or module completion is claimed.

### Research implications refreshed from official sources
- OWASP's current Multi-Tenant Application Security Cheat Sheet explicitly addresses verified tenant context, asynchronous consumers, cache/session keys, object storage, offboarding, audit and tenant-aware quotas. ULMS acceptance must test these paths, not only HTTP middleware.
- NIST SP 800-207 remains the zero-trust reference: network location is not implicit trust; authenticate and authorize subjects and devices per resource access.
- WCAG 2.2 remains the preferred W3C accessibility baseline. Automated scans alone do not prove conformance; keyboard, focus, assistive technology, zoom/reflow and end-to-end workflows require validation.
- Open Badges 3.0's 29 June 2026 final release aligns with W3C Verifiable Credentials Data Model 2.0 and supports portable achievement claims and learner records. ULMS must retain its own credential authority, issuer keys, status and verification services; exchange compatibility is optional.
- Erasmus Without Paper is a higher-education mobility exchange network. ULMS should own mobility records and workflows and offer an optional integration boundary rather than depend on the network as its system of record.

### Acceptance discipline
A successful workflow validates only the tested commit and its configured checks. It does not prove complete module scope, live provider connectivity, live production database operation, browser acceptance, deployment, backup restoration or institutional acceptance. Keep every affected module In Progress until its complete acceptance evidence is recorded.


### Additional finance delivery — merged
- Companion PR #1029, `fix(finance): enforce refund lifecycle timestamp ordering`, was merged on 23 December 2026 as `e517dc82751bf962efc87667e3e4cc912fa71166`. Exact-head ULMS CI, CodeQL, API container, dependency review and repository governance passed. The increment rejects refund review, provider submission and verified provider outcomes whose timestamps predate their required preceding lifecycle state. This is temporal policy hardening only; it does not complete refund orchestration, ledger reversal posting, provider cryptographic verification or reconciliation.


## Live repository checkpoint refresh — 24 December 2026 (latest audit)

### Open pull-request inventory
A fresh GitHub search for open pull requests returned 14 open PRs in `helloinnovators4/ulms` and 73 in `developulms/ulms` at this checkpoint. This is a live PR inventory, not a module count and not a measure of completed work. Older PR-count statements in this document are superseded by this checkpoint.

### Exact-head implementation verification
- Primary PR #370, head `7a18932861a0aba670f42df954d4d5aa599c84e5`: ULMS CI, CodeQL, dependency vulnerability audit and repository governance all passed.
- Companion PRs #1093 through #1099: all seven current exact heads passed the five configured workflow groups (ULMS CI, CodeQL, API container image, dependency review and repository governance). They cover announcement lifecycle input, staff profile, student profile, student ledger, circulation, transcript and responsibility-assignment boundary hardening. All remain draft/unmerged; each is a narrow security increment, not a completed module.
- Companion PR #721 (OPS-001), updated head `a07a9379ca8197271ae7c7177cb15ac4c0576a3e`: added pre-traversal limits for array items (100), object properties (100), total payload nodes (500) and aggregate UTF-8 text (64 KiB), with regression tests. Push-triggered ULMS CI, CodeQL and repository governance were queued at the last poll; do not mark this increment verified until they complete successfully.
- Companion PR #724 (OFF-002), head `def0cbdc07770e040c3ee2a846b7120a6279629c`: push-triggered ULMS CI, CodeQL and repository governance passed. The PR remains draft; browser-backed IndexedDB integration and end-to-end synchronization acceptance remain outstanding.
- Companion PR #721 and #724 remain drafts. No production acceptance is inferred from CI.

### Current official research references refreshed
- OWASP Multi-Tenant Application Security Cheat Sheet: `https://cheatsheetseries.owasp.org/cheatsheets/Multi_Tenant_Security_Cheat_Sheet.html`. Explicitly apply server-verified tenant context across APIs, queues, idempotency, retries, dead-letter access, cache, storage, onboarding/offboarding and audit. Shared queues are not isolation boundaries.
- NIST SP 800-207 Zero Trust Architecture: `https://csrc.nist.gov/pubs/sp/800/207/final`. Authenticate and authorize subjects/devices at resource access; network location must not confer implicit trust.
- W3C WCAG 2.2: `https://www.w3.org/TR/WCAG22/`. Use the latest W3C recommendation as the accessibility baseline and retain manual keyboard, focus, assistive-technology, zoom and workflow acceptance.
- 1EdTech Open Badges 3.0 final release (29 June 2026): `https://1edtech.github.io/openbadges-specification/ob_v3p0.html`. Aligns with W3C Verifiable Credentials Data Model 2.0. ULMS remains the authoritative issuer and verifier; compatibility is optional.
- European Commission Erasmus Without Paper: `https://erasmus-plus.ec.europa.eu/european-student-card-initiative/ewp`. The institution retains its own mobility management system and connects to an exchange network; ULMS must keep its own student mobility records authoritative.
- MongoDB transactions and Change Streams: `https://www.mongodb.com/docs/manual/core/transactions/` and `https://www.mongodb.com/docs/manual/changestreams/`. Keep multi-document consistency and resumable event observation within ULMS-owned persistence and event workflows.

### OPS-001 payload resource limits
The initial job-envelope policy bounded serialized payload bytes but did not bound array cardinality, object property cardinality or total nodes before recursive snapshot creation. PR #721 now adds pre-traversal cardinality/node/text limits and tests. The new head is pending exact-head CI at the time of this record. The durable job store, queue leases, worker runtime, handler authorization, transactional scheduling, retry/dead-letter persistence, replica-set concurrency and operational metrics remain unimplemented or unaccepted by this PR.

### Status semantics remain unchanged
The canonical catalogues still contain 91 modules, each classified In progress; 0 Planned; 0 fully verified; 0 production accepted. The exact matching catalogue blob SHA remains `1b96aea05539e3991d3657c74e283619b80d6883`. PR count, policy tests and CI results do not alter whole-module completion status.


## Additional institutional research crosswalk — 24 December 2026

### AIMS governance lessons (Uganda)
The Office of the Auditor General's FY2020/21 AIMS information-systems audit records a contested source-code ownership position, unclear system and university-data ownership, absence of an adequate third-party right-to-audit clause, and a failure to keep escrowed source code updated. The audit also records a service interruption associated with unpaid maintenance fees. These are findings from that audit period, not claims about the present-day status of every AIMS deployment. ULMS governance requirements therefore include explicit copyright/IP assignment and contributor terms, institutional data custody, continuous source escrow/mirror updates, third-party audit rights, vendor exit and transition rights, reproducible independent builds, documented support obligations and operational continuity plans. Source: `https://www.oag.go.ug/storage/reports/EDU_FIIT_PJCT_2020_21_1656574371.pdf`.

### ACMIS transition evidence
Busitema University's FY2023/24 annual report describes preparation for transition from AIMS to ACMIS, including server procurement, an implementation inception meeting, a joint technical committee, environment preparation and planned migration/role activities. It describes steps toward operationalization, not proof that ACMIS was fully operational at every institution. ULMS research must distinguish procurement, implementation preparation, migration, go-live and sustained production acceptance. Source: `https://busitema.ac.ug/sites/default/files/downloads/Busitema%20Report%20s3.pdf`.

### Global higher-education capability architecture
UCISA's Higher Education Reference Models provide business and data architecture for a whole-institution view; version 2.6.1 is the latest version identified on the UCISA page. Use it as a capability and data-domain crosswalk, not as an implementation dependency. Source: `https://www.ucisa.ac.uk/communities/enterprise-architecture/herm/`.

### Learning, assessment and analytics research
- 1EdTech QTI 3.0 provides exchange formats for assessment items, tests, results and usage data; ULMS should develop its own assessment engine and optionally implement import/export conformance. Source: `https://www.1edtech.org/standards/qti/index`.
- 1EdTech Caliper Analytics defines shared vocabularies and profiles for learning activity events; ULMS should own its event model and analytics pipeline and optionally map to Caliper. Source: `https://www.1edtech.org/standards/caliper`.
- OpenTelemetry is a vendor-neutral framework for generating, collecting and exporting traces, metrics and logs; it is not itself a telemetry database or dashboard. ULMS should keep backend choice independent. Source: `https://opentelemetry.io/docs/what-is-opentelemetry/`.

### Research-to-implementation rule
For every external reference, maintain a traceability record: capability or risk learned; ULMS-owned domain model/service; optional compatibility profile; data/identity/security boundary; tests and conformance evidence; and explicit statement of what remains independent when the external system is unavailable. Standards support must not turn external APIs into required ULMS runtime dependencies.


### OPS-001 exact-head completion update — 24 December 2026
Companion PR #721 head `a07a9379ca8197271ae7c7177cb15ac4c0576a3e` now has push-triggered ULMS continuous integration, CodeQL and repository governance completed successfully. This confirms the bounded job-envelope policy and regression-test changes on that exact commit. The PR remains draft; no durable worker store, runtime, lease/heartbeat persistence, replica-set concurrency or production acceptance is implied.


### Additional OFF-002 resource-exhaustion hardening — 24 December 2026
- Companion PR #724 adds a pre-serialization traversal budget: maximum 5,000 payload nodes and aggregate 256 KiB UTF-8 text/property-key bytes. The existing per-array (2,000 items), per-object (200 properties), depth (16) and serialized record-size limits remain in place.
- Added regression tests for excessive nested nodes and aggregate text. Latest head: `48c463dcf782f7efac0826e2361845cb8f7a4c0d`.
- Exact-head push workflows (ULMS CI, CodeQL, repository governance) were queued when last polled. The previous head `def0cbdc07770e040c3ee2a846b7120a6279629c` passed those three workflows, but that result does not verify the new head. Keep the new increment pending until all checks pass.
- OPS-001 companion PR #721 latest head `a07a9379ca8197271ae7c7177cb15ac4c0576a3e` passed ULMS CI, CodeQL and repository governance. Its pre-traversal limits (100 array items, 100 object properties, 500 nodes, 64 KiB aggregate text) are verified at that exact commit.
- These are hardening increments within OPS-001 and OFF-002; neither module is complete or production accepted.
