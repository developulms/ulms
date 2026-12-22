# ULMS global ecosystem research and implementation status — 22 December 2026

## Executive position

ULMS is being developed as a multi-tenant university operating ecosystem, not only a learning management system. Preserve the approved React + TypeScript + Vite + Tailwind web/PWA, NestJS + Fastify API, MongoDB-native persistence, tenant-scoped security, modular domain boundaries, MAC, MAD, integration adapters, offline/device capabilities and the approved modular multi-card/multi-tab workspace design.

This document is a research and engineering input. It is not a production-readiness declaration, standards certification, legal opinion, or claim that all 91 modules are complete.

## 1. Live repository and programme checkpoint

Repositories checked on 22 December 2026:

| Repository | Default branch | Recursive tree entries | Frontend source paths | API/service paths | Docs paths |
|---|---|---:|---:|---:|---:|
| developulms/ulms | main | 1,106 | 280 | 483 | 291 |
| helloinnovators4/ulms | main | 522 | 100 | 180 | 211 |

Tree counts are structural measurements, not module-completion metrics. The repositories are independently governed and are not byte-identical. Preserve original-only backend, MongoDB, migration, security, frontend, test and documentation evidence until an equivalent implementation is ported and accepted through contract and integration tests. Do not wholesale-copy either repository over the other.

The development repository's canonical 91-module register currently contains 16 workstreams and 91 atomic module IDs. Recounted from the module rows and mirrored frontend module data after the 22 December mainline merges:

- 74 modules: In progress
- 17 modules: Planned
- 0 modules: fully implemented and verified

A module's status is a planning signal, not proof of end-to-end operational acceptance. The 91-module register defines acceptance criteria and dependencies; the frontend coverage matrix is a separate readiness dimension and must not be conflated with module status. The latest consolidated development branch proposes 74 In progress / 17 Planned; its mainline records 74 In progress / 17 Planned after PR #940 merged. The recovered repository's catalogue and frontend mirrors remain separate acceptance artifacts, and status synchronization must follow reviewed code evidence rather than precede it.

Two eligible, non-draft PRs were merged after all observed exact-head required checks succeeded:
- PR #927, OPS-001 tenant-bound job envelope/retry policy foundation; squash merge commit ef762fd5868b7056a60ee18d37424c04a1b34768.
- PR #928, COM-002 audience-targeting policy status and catalogue synchronization; squash merge commit ae17f01ec4d9a7fd9942e9c6417190778c40f1ce.

The catalogue summary count was then corrected from 63/28 to the actual 64/27 row-level count in both canonical catalogue documents. The module data contains 91 records and independently counts to 64/27. The correction does not change module scope or claim any completed module.

## 2. Global platform research and ULMS decisions

### 2.1 Higher-education and LMS platforms

- Open edX documents a modular platform with a core platform, independently deployed applications and React micro-frontends. Its shared frontend platform centralizes common concerns such as authentication, logging, monitoring and translations. ULMS should reuse this pattern of shared frontend capabilities while retaining its approved application shell and NestJS domain architecture.
- Moodle uses a plugin-centred architecture with component-specific APIs and common permission, configuration and upgrade mechanisms. ULMS should provide a governed extension contract: versioned manifests, scoped permissions, stable APIs, lifecycle hooks, compatibility policy, audit and installation/upgrade controls.
- Sakai demonstrates community-governed open-source higher education software, course workflows, feedback, messaging and LTI integration. ULMS should prioritize standards-based tool connections and institution-level governance.
- Canvas is a useful benchmark for course, assessment, gradebook and integration workflows. Evaluate its published interfaces and implementation evidence rather than treating product feature parity as a substitute for ULMS's broader university administration scope.
- Frappe Education is a useful benchmark for education ERP and administrative workflows. Reuse should be limited to well-isolated ideas or components after license, dependency, security, accessibility and maintenance review.

### 2.2 Interoperability and learning standards

Prioritize standards adapters and canonical data mappings:
- 1EdTech Edu-API for higher-education enterprise data exchange across organizations, courses, enrollments and outcomes.
- LTI 1.3 / LTI Advantage for secure launches and learning-tool services, including assignment and grade exchange.
- QTI for portable assessment items, tests and results.
- Caliper Analytics for learning-event exchange and analytics.
- CASE for competency and academic-standard frameworks.
- Open Badges and Comprehensive Learner Record (CLR) for verifiable, portable achievements and learner records.
- Common Cartridge for learning-content packaging and exchange.
- OneRoster only where K–12 roster/gradebook exchange is relevant; it is not a substitute for higher-education Edu-API.

Implement these at bounded provider-adapter seams. ULMS remains the authoritative owner of its domain records. Mapping or exporting data must not silently overwrite local authoritative records. Standards support must not be described as conformance or certification until official conformance tests and certification requirements are satisfied.

### 2.3 European higher education, EUDI and credentials

- Erasmus Without Paper (EWP) connects institutional mobility systems. Model partner agreements, nominations, learning agreements and amendments, arrival/departure confirmations and transcripts as versioned, auditable, idempotent institutional exchanges. Keep partner credentials and adapter health in MAC; show delivery/backlog/failure state in MAD.
- Regulation (EU) 2024/1183 establishes the European Digital Identity Framework and mandates Member States to provide EUDI Wallets by the end of 2026; the Commission's current page reports wallet rollouts continuing throughout 2027. Treat the legal deadline and real-world availability as separate facts. Design wallet support as a provider-neutral adapter, separate from ULMS OIDC sessions. Use selective disclosure and explicit relying-party/trust requirements.
- Europass European Digital Credentials for Learning (EDC) support electronically sealed, verifiable diplomas, certificates and micro-credentials. Add issuer identity, credential schema/version, subject binding, proof/seal validation, expiry, revocation/status and audit provenance. Keep learner-controlled presentation and do not require a wallet for access to ULMS.
- Treat European credentials as a first-class integration with student records, transcripts, achievements and developer APIs, not as a replacement for authoritative academic records.

### 2.4 Privacy, security, AI governance and accessibility

- GDPR data protection by design/default should become concrete domain controls: purpose limitation, minimization, retention/deletion, access restrictions, subject-rights workflows, audit and controlled exports.
- The EU AI Act has phased application. The Commission's current timeline identifies August 2026 for most applicable provisions/transparency obligations and 2 December 2027 for rules on high-risk systems in specified Annex III areas, including certain education uses. Classification depends on intended purpose and actual use. Do not label every AI feature high-risk or assume all education AI is exempt.
- MAC should maintain the AI-system inventory, purpose, provider/model, data classes, tenant scope, affected people, risk classification, owner, human oversight and lifecycle approvals. MAD should expose usage, risk, incidents and operational health. Consequential admissions, grading, progression and proctoring decisions require legal classification, human review and contest/appeal pathways before activation.
- WCAG 2.2 is the accessibility target. Automated scans alone are insufficient: test keyboard-only operation, focus visibility/order, screen readers, zoom/reflow, contrast, touch target size, error/status announcements and real role-based workflows.

### 2.5 MongoDB-native data and offline-first operations

- Prefer effective document modelling and single-document atomicity where possible. Use MongoDB multi-document ACID transactions when business invariants span multiple documents/collections, and verify those paths on a replica set with rollback, concurrency and failure tests.
- Tenant context must be trusted and immutable across HTTP, workers, scheduled tasks, webhooks, provider adapters and audit/outbox flows. A client-supplied tenant identifier is not an authorization source.
- Offline writes require tenant-partitioned IndexedDB, durable mutation queues, idempotency/replay protection, explicit conflict policy, bounded retry, visible reconciliation and server-authoritative commit state. Do not use generic last-write-wins for grades, finance, identity or official records.
- Browser service workers are event-driven and can be stopped/restarted; do not design them as permanent background daemons. The Device SDK/Local Bridge requires explicit device identity, proof-of-possession, revocation, least privilege and audit.

## 3. Implementation evidence and acceptance boundary

The development repository contains substantive source across the React/Vite frontend, NestJS services, MongoDB migrations and tests, documentation, CI/security workflows and infrastructure. Current work includes foundations across tenant/platform, identity, academic administration, learning, records, people, finance, library, communications, MAC/MAD, integrations, developer ecosystem, offline/device, operations and analytics.

Representative evidence includes:
- React/TypeScript/Vite/Tailwind application and modular workspace source.
- NestJS/Fastify API services and OpenAPI-oriented structure.
- MongoDB migration, index, validation and transactional workflow foundations.
- OIDC/session lifecycle and tenant-bound authorization foundations.
- Academic calendar, curriculum, course, offering, admission and enrollment workflows.
- Gradebook/assessment and academic result foundations.
- Student profile, communications and library workflows.
- MAC privileged administration/policy foundations and MAD operational views.
- PWA/static-shell, IndexedDB and offline synchronization foundations.
- CI, CodeQL, dependency review and repository-governance automation.

A source file, screen, DTO, contract, policy evaluator, migration, unit test or documentation page alone does not establish a complete module. Whole-module acceptance requires the applicable end-to-end workflow, authorization and tenant-isolation checks, persistence and concurrency behavior, audit/outbox behavior, negative tests, browser/accessibility verification, documentation and exact-head CI evidence. Production readiness additionally requires live environment, provider, deployment, operational and recovery acceptance.

## 4. Sixteen parallel workstreams

1. Platform and tenant foundations.
2. Identity and access management.
3. Academic administration.
4. Learning operations.
5. Grades and academic records.
6. Student, staff and faculty.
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

Run these in parallel where dependencies allow. Preserve existing in-progress branches and module IDs; do not start duplicate implementations where a compatible branch or PR already exists. Rebase or port stale branches onto current main only after checking their diffs and tests. Do not merge draft PRs merely because they are mergeable.

## 5. Priority execution sequence

### P0 — repository integrity and delivery controls
- Recount canonical module rows, frontend data, legacy catalogue, coverage matrix and assertions after every merge.
- Keep the two repositories' parity register current; classify paths as identical, divergent, original-only, development-only, obsolete or unresolved.
- Maintain lockfile reproducibility, typecheck/build, tests, CodeQL, dependency review and governance gates.
- Merge only non-draft PRs with fresh exact-head required checks successful and mergeability confirmed.

### P1 — whole-project frontend and lifecycle integration
- Continue every role workspace against all 91 module IDs; complete navigation, tabs, responsive states, loading/empty/error/success states, accessible forms, tables, filters and record detail.
- Connect every screen to real authenticated tenant-scoped APIs and server-validated response contracts; remove placeholders and mock-only success paths from production workflows.
- Complete student, instructor, registrar, finance, librarian, faculty/staff and platform-admin journeys.
- Preserve the approved design system and application shell; do not redesign the ecosystem as isolated demo screens.

### P2 — security, data and operations
- Complete trusted tenant context propagation through workers, webhooks, scheduled jobs and provider integrations.
- Finish production identity-provider configuration, MFA enrollment/recovery, privileged grant lifecycle, audit retention/search and secret rotation.
- Complete transactional outbox/inbox, worker leases/heartbeats, idempotent execution, retries/dead-letter and replay-safe recovery.
- Run actual replica-set HTTP integration tests for rollback, concurrency and cross-tenant negative cases.
- Complete tenant provisioning/lifecycle, MAC configuration and Vercel sync with audited environment promotion.

### P3 — domain and ecosystem expansion
- Finish academic progression, official records/transcripts, results review/release, timetable dependencies and end-to-end enrollment.
- Finish library resource, circulation, reservation and fines workflows.
- Finish fee schedules, student ledger, payment attempts, reconciliation, refunds and provider adapters.
- Finish communications targeting, preferences, localized templates and delivery orchestration.
- Complete reporting/export/search and MAD aggregation with tenant-safe, permissioned data.
- Deliver EWP, EDC/EUDI, Edu-API, LTI, QTI and Caliper adapters through provider contracts and sandbox/conformance testing.
- Complete durable offline workflows and Device SDK lifecycle/security acceptance.

## 6. Source register

Official and primary references consulted for this refresh:

- 1EdTech Standards Portal: https://standards.1edtech.org/
- Edu-API: https://www.1edtech.org/standards/edu-api
- LTI: https://www.1edtech.org/standards/lti
- Open edX architecture: https://docs.openedx.org/en/latest/developers/references/developer_guide/architecture.html
- Open edX platform overview: https://docs.openedx.org/en/latest/developers/concepts/platform_overview.html
- Moodle architecture: https://docs.moodle.org/dev/Moodle_architecture
- Moodle component communication: https://moodledev.io/general/development/policies/component-communication
- Sakai: https://www.sakailms.org/
- Erasmus Without Paper: https://erasmus-plus.ec.europa.eu/european-student-card-initiative/ewp
- EWP workflow: https://erasmus-plus.ec.europa.eu/european-student-card-initiative/ewp/how-it-works
- EUDI Regulation: https://digital-strategy.ec.europa.eu/en/policies/eudi-regulation
- Europass EDC: https://europass.europa.eu/en/european-digital-credentials-learning
- EU AI Act timeline: https://ai-act-service-desk.ec.europa.eu/en/ai-act/timeline/timeline-implementation-eu-ai-act
- GDPR: https://eur-lex.europa.eu/eli/reg/2016/679/oj/eng/
- WCAG 2.2: https://www.w3.org/TR/wcag/
- MongoDB transactions: https://www.mongodb.com/docs/manual/core/transactions/
- PWA offline/background operation: https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Offline_and_background_operation

## 7. Verification and limitations

This refresh uses repository tree/catalogue evidence and official documentation. It does not claim that every external source was exhaustively evaluated, that every module has been independently tested in a live environment, or that ULMS is production-ready. Research findings are design/backlog inputs; each implementation decision still requires license, security, privacy, accessibility, compatibility and operational review.


## 8. Live status and research delta — 22 December 2026

- The canonical 91-module register now reads **73 In progress / 18 Planned / 0 fully implemented and verified**. FIN-004 (PR #932), OFF-005 (existing enrollment and Ed25519 proof-of-possession foundations) and COM-001 (announcement lifecycle policy increment) are in progress only; none is complete.
- A 1EdTech Europe announcement dated 18 December 2026 proposes two European profile working groups: an Edu-API profile aligned with the European Learning Model and a Digital Credentials profile aligning Open Badges 3.0 and CLR 2.0 with the European Learning Model and EUDI/Europass wallets. Both are expected to begin in January 2027 and operate during the first half of 2027. ULMS should keep adapter contracts versioned and monitor these profiles rather than hard-code unfinalized European extensions. Source: https://1edtech.eu/news/edu-api-european-profile/
- 1EdTech's Standards Portal identifies Edu-API v1.0 as a final specification and describes standardized higher-education exchange; certification remains a separate process. Sources: https://standards.1edtech.org/edu-api/ and https://www.1edtech.org/specifications
- OWASP ASVS 5.0.0 is the stable application-security verification baseline published 30 May 2025; use it as testable requirements, not as an OWASP certification claim. Source: https://asvs.owasp.org/
- MongoDB documents multi-document ACID transactions for invariants spanning documents/collections and retryable writes for supported replica-set/sharded deployments. Use transactions selectively and test rollback, retries and contention. Sources: https://www.mongodb.com/docs/manual/core/transactions/ and https://www.mongodb.com/docs/manual/core/retryable-writes/
- Europass EDC credentials are electronically sealed and verifiable learning credentials; model issuer identity, credential provenance, verification, status and learner-controlled sharing. Source: https://europass.europa.eu/en/european-digital-credentials-learning

The structural counts are live tree measurements, not completion metrics. Original-repository catalogue synchronization is tracked separately and does not imply code parity.


## 9. Parallel module increment — COM-001 (22 December 2026)

COM-001 Notice and announcement publishing moves from Planned to In progress after adding a deterministic tenant-bound publication lifecycle policy and tests. The policy enforces creator submission, independent approval, optional future scheduling, due-time publication, optimistic version checks and terminal withdrawal with an audit reason. It does not provide persisted announcements, authenticated authoring, bulk dispatch or delivery providers. Those remain explicit production acceptance requirements in the COM-001 module record.

The canonical 91-module roll-up is now **73 In progress / 18 Planned / 0 fully implemented and verified**. This is a planning status update only; it is not an increase in fully accepted modules.


## 10. Additional standards and implementation research — 22 December 2026

- **Edu-API:** 1EdTech lists Edu-API v1.0 as Final, with its best-practices guide still Candidate Final. Use Edu-API for higher-education organization/course/enrollment/outcome exchanges; keep mappings at adapter boundaries and do not claim certification without completing the separate conformance process. [Specification](https://standards.1edtech.org/edu-api/) [Standards/certification policy](https://www.1edtech.org/specifications)
- **LTI:** use LTI 1.3 and LTI Advantage for secure external learning-tool launches and service integrations, including grade/assignment services; keep OAuth/OIDC launch validation and tool trust configuration in the integration security model. [1EdTech LTI](https://standards.1edtech.org/lti/)
- **Credentials:** Open Badges 3.0 is a final release issued 29 June 2026. Europass EDC infrastructure issues tamper-evident learning credentials in JSON-LD aligned with W3C Verifiable Credentials v1.1 and the European Learning Model. Design issuer trust, proof validation, status/revocation, learner presentation and provenance as separate controls. [Open Badges 3.0](https://www.imsglobal.org/spec/ob/v3p0) [Europass developer infrastructure](https://europass.europa.eu/en/information-developers)
- **Identity:** WebAuthn Level 3 became a W3C Recommendation on 25 August 2026; it supports strong public-key credentials scoped to a relying party. OAuth 2.0 Security BCP RFC 9700 (January 2025) should guide OAuth deployments, while OpenID Connect Core provides the identity layer. SCIM RFC 7644 remains the standard HTTP protocol reference for cross-domain identity provisioning. [WebAuthn L3](https://w3c.github.io/webauthn/) [RFC 9700](https://www.rfc-editor.org/rfc/rfc9700.html) [OIDC Core](https://openid.net/specs/openid-connect-core-1_0.html) [SCIM RFC 7644](https://www.rfc-editor.org/info/rfc7644/)
- **Accessibility:** WCAG 2.2 is a W3C Recommendation and has also been approved as ISO/IEC 40500:2025. Set WCAG 2.2 AA as the product verification target; combine automation with manual keyboard, screen-reader, zoom/reflow, focus, contrast and mobile touch testing. [W3C WCAG 2.2](https://www.w3.org/TR/wcag/) [ISO/IEC recognition](https://www.w3.org/press-releases/2025/wcag22-iso-pas/)
- **Application security:** OWASP ASVS 5.0.0 is the stable release dated 30 May 2025. Map controls to versioned ASVS requirements and attach test evidence; do not describe the project as OWASP-certified. [OWASP ASVS](https://asvs.owasp.org/)
- **MongoDB:** multi-document transactions are available on replica sets and sharded clusters; change streams are also available there. Prefer schema design and single-document atomicity first, then use transactions for cross-document invariants and test rollback/retries/concurrency. [Transactions](https://www.mongodb.com/docs/manual/core/transactions/) [Change streams](https://www.mongodb.com/docs/manual/changestreams/)
- **Offline PWA:** Background Synchronization API support remains limited across browsers. ULMS must have foreground/reconnect retry paths and explicit sync state rather than treating background sync as guaranteed. [MDN Background Sync](https://developer.mozilla.org/en-US/docs/Web/API/Background_Synchronization_API)
- **Open-source architecture patterns:** Open edX documents independent applications and React micro-frontends over a core platform; Moodle documents a plugin architecture with common permission/configuration/upgrade behavior. Reuse these patterns at ULMS's existing module and extension boundaries, not by importing their application stacks wholesale. [Open edX architecture](https://docs.openedx.org/en/latest/developers/references/developer_guide/architecture.html) [Moodle architecture](https://docs.moodle.org/dev/Moodle_architecture)

These are architectural inputs. Each adoption still requires license, security, privacy, compatibility and operational review.


### European standards watch — 22 December 2026

1EdTech Europe has also announced a Digital Credentials European Profile working group, alongside the Edu-API profile group. Its proposed scope includes aligning Open Badges 3.0 and Comprehensive Learner Record 2.0 with the European Learning Model, micro-credential needs, and EUDI/Europass wallet infrastructure. Both groups are planned to start in January 2027 and focus their initial work in the first half of 2027. ULMS should track the work as versioned adapter profiles and defer profile-specific required fields until specifications and certification guides are final. Sources: https://1edtech.eu/news/edu-api-european-profile/ and https://1edtech.eu/news/digital-credentials-european-profile/.

The Commission's EUDI page distinguishes the legal requirement to provide wallets by the end of 2026 from the practical roll-out, which it currently says will continue throughout 2027. ULMS should implement a wallet-provider adapter and trust/credential verification boundary without assuming every learner or institution will already have a usable wallet. Source: https://digital-strategy.ec.europa.eu/en/policies/eudi-regulation.


## 11. Additional existing implementation increments reconciled — 22 December 2026

The mainline source and tests already contain partial implementation increments for six further modules, now reflected in the branch's synchronized catalogue and frontend traceability mirrors:
- **LIB-002:** digital-resource license policy validates tenant/resource binding, license state and time window, action/audience entitlement, concurrency and explicit offline rights. Registry, secure delivery and operational integrations remain open.
- **LRN-004:** tenant-scoped assignment lifecycle API and LearningWorkspace support draft creation, publish/close, student submission/resubmission and instructor review/return with deadline and concurrency controls. Full course workspace, file/rubric integrations and end-to-end acceptance remain open.
- **LRN-006:** Gradebook workspace/API support assessment registers, rosters, draft scores, moderation, grading schemes, result snapshots and release lifecycle. Full acceptance remains open.
- **REC-001:** authenticated draft score entry/revision, active enrollment roster checks, identity-link separation and optimistic concurrency are present.
- **REC-002:** independent assessment moderation, return/reopen lifecycle and immutable reasoned history are present.
- **REC-003:** integrity-protected result snapshots and idempotent release/supersede/revoke events, plus student released-results history/export, are present.

These six status changes describe partial implementation, not completed modules. LRN-001 remains Planned: the existing access evaluator is a foundation, but a full course workspace read API, course content/navigation and connected learner/instructor UI remain outstanding. At that earlier checkpoint the split was **73 In progress / 18 Planned / 0 fully implemented and verified**; the later consolidated PR #940 checkpoint supersedes it with 74/17.


## Later 22 December checkpoint — consolidated delivery branch

This addendum supersedes earlier same-day proposed-branch counts in this document. The canonical `main` branch remains at 66 In progress / 25 Planned until the open consolidated PR #939 is merged. The PR #939 integration branch now carries 74 In progress / 17 Planned across the same 91 unique module IDs. This branch count includes eight partial increments: COM-001, LIB-002, LRN-004, LRN-006, REC-001, REC-002, REC-003 and FIN-001. None is fully accepted.

FIN-001 now has a deterministic fee-schedule policy and focused tests in `services/api/src/finance/fee-schedule-policy.ts` and `services/api/test/fee-schedule-policy.test.cjs`. Its implementation remains partial: tenant reference resolution, persistence, schedule overlap/concurrency controls, authenticated API, transactional audit/outbox, Finance workspace, billing integration, replica-set and browser acceptance remain outstanding.

The companion repository remains an independent reconciliation target. The older 73/18 references in this document are retained as point-in-time history; they are not the current PR #939 branch status.


## 12. Consolidated delivery and current exact-head checkpoint — 22 December 2026

Development main now records **91 modules / 74 In progress / 17 Planned / 0 fully implemented and verified** after PR #940 merged. The REC-005 branch proposes **91 / 75 In progress / 16 Planned / 0 fully implemented and verified** after the ninth partial increment. The nine partial increments are COM-001, LIB-002, LRN-004, LRN-006, REC-001, REC-002, REC-003, FIN-001 and REC-005. None is fully accepted; the latest REC-005 increment remains under review.

The original repository mainline is independently accessible. Its architecture and implementation tree must be preserved; do not overwrite its apps/api and DOCS structures with the development repository's services/api and docs layout. Both repositories' live mainline catalogues currently report 66/25, while code and acceptance evidence remain repository-specific.

The latest CI run on the consolidated branch identified a stale frontend traceability assertion (73/18) and a stale canonical catalogue roll-up that omitted FIN-001 from its 74-item in-progress list. Both were corrected in the latest branch commits. Typecheck, workspace build, API image, CodeQL, dependency review and governance have passed on the preceding tested head; the next exact-head full CI run is required to validate these final documentation/test corrections. Do not merge until all required checks pass on the final head.

New primary-source research validated and added to the main research audit:
- IETF OAuth 2.0 Security BCP RFC 9700 (January 2025): https://www.rfc-editor.org/rfc/rfc9700.html
- OpenID Connect Core 1.0: https://openid.net/specs/openid-connect-core-1_0.html
- OWASP ASVS 5.0.0 (30 May 2025): https://asvs.owasp.org/
- ISO/IEC 27001:2022: https://www.iso.org/standard/27001
- ISO/IEC 27701:2025: https://www.iso.org/standard/27701
- GDPR processing principles: https://commission.europa.eu/law/law-topic/data-protection/information-business-and-organisations/principles-gdpr_en
- WCAG 2.2: https://www.w3.org/TR/2024/REC-WCAG22-20241212/
- 1EdTech Edu-API/LTI standards: https://standards.1edtech.org/ and https://www.1edtech.org/standards/lti
- Erasmus Without Paper workflows: https://erasmus-plus.ec.europa.eu/european-student-card-initiative/ewp/how-it-works
- ISO 20022:2026: https://www.iso.org/standard/20022-1
- ISO 4217 currency codes: https://www.iso.org/standard/64758.html
- MongoDB transactions/change streams: https://www.mongodb.com/docs/manual/core/transactions/ and https://www.mongodb.com/docs/manual/changestreams/
- EU AI Act current implementation timeline: https://ai-act-service-desk.ec.europa.eu/en/ai-act/timeline/timeline-implementation-eu-ai-act

The AI Act is risk- and use-case-based. The current Commission timeline reflects staged applicability, including the 2 December 2027 date for certain high-risk education uses following the 2026 political agreement. Reassess the live legal timeline before product release; this research is not legal advice or a compliance certification.


## REC-005 parallel delivery — 22 December 2026

A current-main-based branch adds a deterministic tenant-bound transcript snapshot policy and tests. The tenant ID is supplied by the trusted service boundary, record payloads are strict, result snapshots are canonicalized and immutable, timezone-aware timestamps and bounded credit precision are validated, duplicate results/attempts are rejected, and digest verification is constant-time. The SHA-256 value is only an integrity checksum, not a signature or issuer proof.

Development main remains 74 In progress / 17 Planned. The REC-005 branch proposes 75 In progress / 16 Planned; authorized released-result reads, immutable MongoDB revision persistence, issuer signing, revocation/reissue, audit/outbox, official document rendering and student/registrar workspace acceptance remain outstanding.
