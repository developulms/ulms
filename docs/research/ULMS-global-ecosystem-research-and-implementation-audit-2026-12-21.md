> **Live recheck notice (2026-12-21):** This document preserves its original point-in-time audit snapshot. Its initial module totals, workstream roll-up, PR counts and repository heads are historical and must not be used as current status. The canonical catalogue on primary `main` is now **91 modules / 49 In progress / 42 Planned / 0 verified complete**. See [the live global ecosystem recheck](ULMS-live-global-ecosystem-recheck-2026-12-21.md) for the current 19:00 UTC+03:00 repository, CI, module-by-module, research and parallel execution update. The canonical catalogue remains the status authority.

# ULMS global ecosystem research and implementation audit — 2026-12-21

**Audit date:** 2026-12-21  
**Primary repository:** `developulms/ulms`  
**Audited main commit at initial snapshot:** `8d5563140495a69942f2e9833b5664af3909e6bf`  
**Companion repository:** `helloinnovators4/ulms`  
**Companion main commit at initial snapshot:** `ee178c4bd5b4feafad166dc4e5326569582b4c55`  
**Canonical module register:** `docs/modules/catalog.md` on the primary repository.

> This is a point-in-time repository and research audit, not a declaration of production readiness, standards certification, legal compliance, or complete module delivery.

## 1. Executive findings

- The canonical programme contains **91 atomic modules across 16 workstreams**.
- **Current `main` baseline after merged PRs #869 and #871:** 91 modules; **48 In progress / 43 Planned / 0 accepted / 0 verified complete**. The merged ACA-008 timetable and OFF-001 PWA corrections are reflected in main, as is the COM-004 localized-template policy slice. The COM-005 draft branch proposes a further correction to **49 In progress / 42 Planned**, but that branch count is not yet the main count.
- “In progress” means a partial implementation, policy, UI/API slice, test or other delivery has begun. It does not mean end-to-end operational.
- The primary repository file scan of **947 files** (283 under `apps/web/`, 236 under `services/api/src/`, 156 under `services/api/test/`, 240 under `docs/`, and 59 migration-path files) is an earlier audit snapshot, not a current tree-size claim.
- The companion repository file scan of **495 files** (105 under `apps/web/`, 168 under `apps/api/src/`, 77 under recorded API test paths, 205 under `DOCS/`, and 57 migration-path files) is an earlier audit snapshot, not a current tree-size claim.
- Latest recorded main-tree path comparison: **104 shared paths, 917 primary-only paths and 416 companion-only paths**. These are path counts only, not semantic equivalence; neither repository may be overwritten on this basis.
- Latest recorded open-PR snapshot: **69 open / 69 draft / 0 ready** in the primary repository and **5 open drafts** in the companion repository. Draft work is not merged work.
- Latest recorded repository heads for this recheck: primary `developulms/ulms` `main` at `16c6f41e1439e2e7719f29219d43573886a9624e`; companion `helloinnovators4/ulms` `main` at `df7ea16f9cca66e66261ccd9d9f889bc95e98bef`. PR #869 is based on the primary main commit and proposes the catalogue correction described above.
- Current CI evidence is commit-specific. Green CI does not prove all modules, live IdP, production integrations, deployment, backup/restore or user journeys are accepted.

## 2. Canonical 91-module status

### 2.1 Workstream roll-up

| Workstream | Total | In progress | Planned |
|---|---:|---:|---:|
| Platform and tenant foundations | 6 | 6 | 0 |
| Identity and access management | 8 | 8 | 0 |
| Academic administration | 8 | 7 | 1 |
| Learning operations | 8 | 4 | 4 |
| Grades and academic records | 5 | 1 | 4 |
| Student, staff and faculty | 5 | 1 | 4 |
| Finance and payments | 7 | 2 | 5 |
| Library services | 5 | 0 | 5 |
| Communication and notices | 5 | 2 | 3 |
| Master Admin Console | 5 | 3 | 2 |
| Master Admin Dashboard | 5 | 3 | 2 |
| Integration and orchestration | 5 | 3 | 2 |
| Developer ecosystem | 4 | 1 | 3 |
| Offline and device capabilities | 5 | 1 | 4 |
| Operations and reliability | 6 | 3 | 3 |
| Reporting, search and data insights | 4 | 1 | 3 |
| **Total** | **91** | **45** | **46** |

### 2.2 In-progress module IDs

- Platform: PLT-001, PLT-002, PLT-003, PLT-004, PLT-005, PLT-006.
- Identity/security: IAM-001, IAM-002, IAM-003, IAM-004, IAM-005, IAM-006, IAM-007, IAM-008.
- Academic administration: ACA-001, ACA-002, ACA-003, ACA-004, ACA-005, ACA-006, ACA-007.
- Learning: LRN-003, LRN-005, LRN-007, LRN-008.
- Grades/records: REC-004.
- People: PPL-001.
- Finance: FIN-005, FIN-007.
- Communications: COM-003, COM-004.
- MAC: MAC-002, MAC-004, MAC-005.
- MAD: MAD-002, MAD-003, MAD-004.
- Integrations: INT-001, INT-002, INT-003.
- Developer ecosystem: DEV-001.
- Offline/device: OFF-002.
- Operations: OPS-002, OPS-003, OPS-004.
- Analytics: ANA-002.

### 2.3 Planned module IDs

- Academic administration: ACA-008.
- Learning: LRN-001, LRN-002, LRN-004, LRN-006.
- Grades/records: REC-001, REC-002, REC-003, REC-005.
- People: PPL-002, PPL-003, PPL-004, PPL-005.
- Finance: FIN-001, FIN-002, FIN-003, FIN-004, FIN-006.
- Library: LIB-001, LIB-002, LIB-003, LIB-004, LIB-005.
- Communications: COM-001, COM-002, COM-005.
- MAC: MAC-001, MAC-003.
- MAD: MAD-001, MAD-005.
- Integrations: INT-004, INT-005.
- Developer ecosystem: DEV-002, DEV-003, DEV-004.
- Offline/device: OFF-001, OFF-003, OFF-004, OFF-005.
- Operations: OPS-001, OPS-005, OPS-006.
- Analytics: ANA-001, ANA-003, ANA-004.

The catalogue is the status authority. Do not copy stale totals from older roadmap snapshots or infer completion from an open PR, branch, screen, scaffold, policy helper or isolated test.

## 3. What is implemented: evidence-based summary

### 3.1 Frontend and user experience

The primary repository contains a substantial React/TypeScript/Vite/Tailwind workspace application, role-based navigation, responsive domain workspaces, multi-tab workspace navigation, the 91-module explorer, frontend contract tests and accessibility work. Dedicated areas include academic administration, admissions/enrolment, Gradebook/results, Learning, MAC, MAD and device/PWA interfaces.

The 91-module frontend coverage matrix and Phase 122 catalogue guard provide traceability. This is not proof that every module has a complete operational UI. Each screen must connect to an authenticated, tenant-scoped API and display truthful unavailable/pending states rather than fabricated data.

### 3.2 Backend and academic vertical slices

The primary repository includes NestJS/Fastify API foundations and bounded slices for academic calendar/term lifecycle, organization hierarchy, curriculum/course catalogue, course offerings, admissions/enrolment, assessments/Gradebook, moderation, immutable result snapshots and released student results. Attendance and discussions have policy foundations and ongoing work. ACA-008 has a merged timetable workspace, tenant-scoped API, MongoDB migration and conflict-validation slice; its full module acceptance remains open.

### 3.3 Identity, security and governance

Present foundations include OIDC Authorization Code + PKCE, issuer/discovery/JWKS and ID-token validation, verified tenant-session discovery/selection, session lookup, logout/revocation evidence, privileged MFA step-up policy, scoped grants, RBAC/ABAC foundations, trusted tenant context, metadata-only audit envelopes and secret-reference policy.

Remaining acceptance includes refresh rotation and full session lifecycle, production identity-provider provisioning, provider enrollment/recovery for MFA, complete route/permission coverage, persistent privileged-grant lifecycle and approval, shared audit writer/producer coverage, vault/KMS integration, and end-to-end browser and replica-set tests for all critical journeys.

### 3.4 MongoDB-native data platform

The primary repository includes native MongoDB driver integration, tenant-scoped persistence boundaries, versioned migrations, replica-set transaction execution and transactional outbox foundations. CI has a three-member MongoDB replica-set test topology. Production acceptance still requires deployed topology/failover evidence, least-privilege runtime and migration roles, tenant-negative HTTP tests across every domain, backup/restore drills, measured RPO/RTO and recovery evidence.

### 3.5 Finance, communications, integrations and analytics

Finance includes scholarship/waiver and read-only reconciliation policy foundations; authoritative fee, ledger, payment, refund and posting lifecycles remain incomplete. Communications includes tenant-scoped inbox/read-state and outbox persistence; announcements, audience targeting and external channel delivery remain incomplete. Integrations include durable event/outbox, webhook verification foundations and worker/orchestration components; runtime connectors, durable idempotency, credential quotas, provider delivery and SDK lifecycle remain open. Analytics includes governed metric definitions and bounded export policy; query execution, lineage and full MAD reporting remain open.

### 3.6 MAC and MAD

MAC foundations cover platform configuration policy, integration/provider governance, privileged grant inventory, environment configuration and demo-data controls. MAC-005 now has synthetic TEST/SANDBOX-only fixture validation, two-person approval, separately executed create/enable/disable/hide/unhide/remove transitions, disabled-by-default creation, metadata-only inventory and transactional integrity-audited execution. Browser lifecycle, complete consumer isolation, production-path exclusion, retention/monitoring and exact-head replica-set acceptance remain open. MAC still needs full authenticated administration APIs and workspaces, durable configuration registry, approval workflow, Vercel sync/drift/rollback and deployment verification. Demo data remains synthetic, isolated, reversible and prohibited from automatic production seeding.

MAD includes tenant activity/onboarding visibility, service reliability SLI/SLO policy foundations and a deterministic source-attributed resource-utilization evaluation policy. MAD-004 remains partial: authenticated telemetry ingestion, durable trends, MAC-governed inventory/thresholds, MAD dashboards, alert lifecycle and operational acceptance remain open. Authoritative telemetry ingestion, freshness, resource and financial metrics, alert lifecycle, backup posture and complete operational dashboards remain outstanding.

### 3.7 Offline, devices and operations

PWA shell and device workspace foundations exist. IndexedDB partitioning, durable queues and deterministic conflict-policy work are underway. Full authenticated offline data lifecycle, safe replay/idempotency, device registration/trust, local bridge/SDK, sync recovery and operational telemetry remain open. Generic last-write-wins must not be used for grades, transcripts, financial ledgers or identity data.

## 4. Two-repository reconciliation

The repositories represent one ULMS ecosystem but have different maturity, structure, toolchains and unique assets.

- Primary `developulms/ulms`: broader 91-module catalogue and frontend coverage; Node 22 / pnpm 10 baseline.
- Companion `helloinnovators4/ulms`: significant earlier security, Gradebook, audit and replica-set acceptance history; Node 20.19 / pnpm 9 baseline and legacy `DOCS/` conventions.
- Do not conflate the companion's historic 32-module delivery register / workspace counts with the primary's 91 atomic modules.
- Preserve both unique codebases, test suites, migrations, docs, CI configuration and acceptance evidence.
- Reconcile file-by-file and subsystem-by-subsystem. Resolve case-sensitive `DOCS/` versus `docs/` intentionally.
- Do not copy root package manifests or lockfiles across repositories without reconciling engines, package manager versions, scripts, dependencies and workspace layout.
- Keep a disposition map for identical, primary-only, companion-only, divergent, superseded and unresolved assets.
- Cross-link canonical module IDs and record per-repository commit, PR and CI evidence. Passing checks in one repository never substitute for the other.

## 5. Global ecosystem research and design implications

This review compares ULMS scope with current public standards, regulatory frameworks and platform practices. It identifies implementation targets; it does not claim certification or legal compliance.

### 5.1 Interoperability and learning standards

1EdTech's standards portfolio includes Edu-API for higher-education enterprise data, LTI 1.3 / LTI Advantage for secure external learning-tool launches and services, QTI for assessment exchange, Common Cartridge for content portability, Caliper for learning analytics, CASE for competency frameworks, and Open Badges / Comprehensive Learner Record for portable achievements. OneRoster is relevant where school-level roster exchange is needed; it is not a replacement for higher-education Edu-API.

**ULMS implication:** create versioned provider adapters and canonical internal contracts. Prioritize Edu-API for SIS/academic exchange, LTI 1.3 Advantage for learning tools, QTI for assessment banks, Caliper for activity telemetry, and CLR/Open Badges for learner credentials. Keep standards mappings outside domain logic, validate signatures/scopes, support idempotency and record provenance. Certification must only be claimed after the relevant conformance process.

### 5.2 European higher-education interoperability

The European Student Card Initiative and Erasmus Without Paper enable secure digital mobility administration and institutional data exchange. European digital credential work aligns ELM/European Digital Credentials with portable credentials and international Open Badges.

**ULMS implication:** treat student mobility, exchange agreements, incoming/outgoing mobility, learning agreements, recognition and transcript exchange as explicit integration capabilities. Build adapters for Erasmus Without Paper and European Student Card/ESC-R as separately governed provider integrations; preserve institution-owned records and consent/legal basis.

### 5.3 Privacy, AI governance and accessibility

GDPR requires lawful, fair and transparent processing, purpose limitation, data minimisation, accuracy, storage limitation, integrity/confidentiality and accountable governance. The EU AI Act identifies certain education/vocational-training AI uses—including admission/access and certain evaluation or monitoring decisions—as potentially high-risk under its conditions. WCAG 2.2 is the current W3C Recommendation for web accessibility. ISO 21001:2025 is the current edition of the educational-organization management-system standard.

**ULMS implication:** maintain data inventory, purpose/legal-basis records, retention/deletion controls, data-subject workflows, processor/subprocessor registers, residency and breach-response procedures. AI-assisted features need use-case classification, human oversight, traceability, contestability, bias evaluation and institution-level configuration. Accessibility acceptance must combine automated and manual keyboard, screen-reader, zoom/reflow, focus, contrast and mobile testing. ISO 21001 can inform institutional quality workflows; do not claim certification from software features.

### 5.4 Open platform and product ecosystem benchmarks

Open edX's 2026 impact material emphasizes a composable frontend architecture, plugin slots, documented APIs and flexible permissions. Canvas exposes a broad REST API and OpenAPI-oriented developer documentation. These are useful patterns, not templates to copy wholesale.

**ULMS implication:** preserve a stable shell and shared design system while making domain workspaces independently extensible. Use plugin contracts, capability discovery, versioned APIs, event schemas, tenant-scoped credentials, sandboxing, audit and compatibility policy. Benchmark workflow completeness, integration breadth, accessibility and operator experience—not feature-count marketing.

## 6. Global target architecture and quality requirements

- **Experience:** React/TypeScript, responsive web/PWA, multi-card and multi-tab workspaces, role-specific experiences, accessibility by design.
- **Domain services:** NestJS/Fastify, bounded contexts, REST/OpenAPI, WebSockets where justified, background workers and explicit domain events.
- **Persistence:** MongoDB native driver, tenant-scoped repositories, validated schemas, migrations, indexes, replica-set transactions, outbox/inbox and idempotent consumers.
- **Identity:** OIDC, MFA, RBAC+ABAC, trusted tenant context, privileged access, workload identities, secrets vault and immutable audit evidence.
- **Integration:** provider adapters, webhooks, event contracts, rate limits, retries, dead-letter/replay controls, developer portal, SDKs and conformance test harnesses.
- **Offline/device:** encrypted and partitioned local storage where appropriate, durable mutation queue, replay/idempotency, conflict policies by data class, device registration and revocation.
- **Governance:** MAC as the control plane; MAD as the operational plane; shared authorization, audit, telemetry and policy services.
- **Operations:** SLOs, traces/metrics/logs, alerting, backup/restore, disaster recovery, incident response, release/rollback and evidence retention.

## 7. Parallel execution plan

Parallel work must respect dependency order and preserve the current modules already in progress.

### Track A — unblock shared foundations
1. Complete trusted tenant context across HTTP, workers, events, jobs and provider callbacks.
2. Finish OIDC/session lifecycle, production IdP provisioning, MFA enrollment/recovery and permission-route inventory.
3. Complete audit writer, privileged grant approval and secret/vault integration.
4. Close MongoDB replica-set tenant-negative tests, transaction rollback and migration/runtime privilege checks.

### Track B — expand academic and learner workflows
1. Finish ACA-008 timetable/room scheduling and connect term, course, staff, cohort and room dependencies.
2. Advance LRN-001–004 and LRN-006 through learning workspace, content, activities, assignments/submissions and grade aggregation.
3. Advance REC-001–003 and REC-005 through grade entry, review, publication, transcript generation and integrity verification.
4. Complete PPL-002–005 profiles, responsibilities, assignments, availability and documents.

### Track C — institutional services
1. Start library catalogue/holdings and progress through digital resources, circulation, reservations and fines.
2. Complete finance fees, ledger, payments, receipts and refunds while advancing reconciliation and waivers.
3. Complete announcements, targeting, templates and preferences while extending notification delivery.

### Track D — platform governance and ecosystem
1. Advance MAC-001/003/005 tenant administration, security policy and synthetic demo-data lifecycle.
2. Advance MAD-001/004/005 health, resource/financial metrics and alert operations while finishing MAD-002/003.
3. Advance INT-004/005 provider adapters and event delivery; DEV-002–004 credentials, SDKs and extension lifecycle.
4. Advance OFF-001/003–005 offline data, device trust, synchronization recovery and local bridge.
5. Advance OPS-001/005/006 job orchestration, incident/recovery and reliability operations; ANA-001/003/004 reporting, search and insight delivery.

### Track E — frontend parity and release acceptance
For every module, complete the vertical slice: workspace/UI, authenticated API, tenant-scoped persistence, authorization, audit/outbox, validation, negative tests, loading/empty/error states, responsive/accessibility tests, documentation and exact-head CI. Maintain the approved interface direction. Do not mark modules complete until end-to-end acceptance passes.

## 8. Prioritized blockers and risks

1. **Catalogue drift:** README and older research snapshots retain historical splits. Use the actual branch being reported: primary `main` is **45/46**, while PR #869 proposes **47/44** after reconciling ACA-008 and OFF-001. Synchronize summaries only with the branch they describe.
2. **PR accumulation:** the primary repository has many open drafts; prioritize consolidation, superseded-branch closure and exact-head CI rather than opening duplicate slices.
3. **Two-repository divergence:** the latest path comparison records 104 shared paths, 917 primary-only and 416 companion-only. Semantic and security parity still require subsystem-level review.
4. **Frontend/backend mismatch:** a visible workspace may not have a production API. Keep capability states honest.
5. **Security completeness:** session lifecycle, route authorization, secret vault, audit writer and async tenant context remain high-risk integration gates.
6. **Production readiness:** no claim of live production acceptance without verified deployment, real identity provider, database topology, monitoring, restore drill and complete user journeys.
7. **Regulatory/standards claims:** standards and legal frameworks inform requirements; ULMS must not claim certification or compliance without formal evidence.

## 9. Acceptance and reporting rules

A module can be marked **verified complete** only when all applicable criteria are evidenced:
- accepted functional requirements and lifecycle;
- frontend and API integration;
- trusted tenant context and negative cross-tenant tests;
- RBAC/ABAC and privileged authorization;
- MongoDB schema/index/migration and transaction correctness;
- audit/outbox/event delivery and idempotency;
- automated unit, integration, API and browser tests;
- accessibility, responsive and offline behavior where applicable;
- exact-head CI/security checks;
- documentation, operator guidance and live acceptance where required.

Report counts separately as planned, in progress, implemented-but-unverified, verified complete and production accepted. Do not combine workstream counts, screen counts, PR counts or source-file counts with atomic module counts.

## 10. External research references

- 1EdTech standards portal: https://standards.1edtech.org/
- 1EdTech specifications and conformance: https://www.1edtech.org/specifications
- Edu-API: https://www.1edtech.org/standards/edu-api
- LTI: https://www.1edtech.org/standards/lti
- Open Badges 3.0: https://www.imsglobal.org/spec/ob/v3p0
- 1EdTech Europe: https://www.1edtech.eu/
- Erasmus Without Paper: https://erasmus-plus.ec.europa.eu/european-student-card-initiative/ewp
- European Student Card Initiative: https://erasmus-plus.ec.europa.eu/european-student-card-initiative
- GDPR, Regulation (EU) 2016/679: https://eur-lex.europa.eu/eli/reg/2016/679/oj/eng/
- EU AI Act, Regulation (EU) 2024/1689: https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:32024R1689
- WCAG 2.2 Recommendation: https://www.w3.org/TR/WCAG22/
- ISO 21001:2025: https://www.iso.org/standard/21001
- Open edX 2026 impact report: https://openedx.org/wp-content/uploads/2026/11/2026-Digital-Impact-Report.pdf
- Canvas LMS API documentation: https://www.instructure.com/doc/api/

## 11. Snapshot corrections

This audit supersedes the older primary-repository status summaries for the 2026-12-21 snapshot. The canonical module catalogue is authoritative: **91 total / 44 in progress / 47 planned / 0 accepted / 0 verified**. Historical snapshots remain historical and must not be silently rewritten as if they were current observations.


## 12. Post-merge delivery checkpoint — 2026-12-21

This addendum records verified changes after the earlier snapshot in this document.

- Primary main is now `8d5563140495a69942f2e9833b5664af3909e6bf`. ACA-008 PR #846 was merged after its six exact-head checks completed successfully. It adds a responsive timetable workspace, tenant-scoped timetable create/list/read/update/publish API, strict MongoDB migration 0052, deterministic room/staff/cohort conflict detection, tests and module routing.
- ACA-008 was previously **Planned** in the canonical 91-module catalogue despite PR #846 already being merged; this stale label is corrected to **In progress** in the current synchronized catalogue because its acceptance gaps remain: authoritative room/staff/cohort registry validation, deeper academic-term dependencies, replica-set HTTP tenant-negative and collision-race tests, full browser E2E and WCAG 2.2 acceptance. A merged vertical slice is not the same as whole-module acceptance.
- MAC-005 demo-data lifecycle evidence was merged immediately before ACA-008; the catalogue now records 44 In progress / 47 Planned. Production demo-data seeding remains prohibited; only isolated non-production synthetic data is permitted.
- OFF-005 device registration has a new draft PR #861. It adds a deterministic pending-enrollment, independent-approval, suspension/reactivation/revocation policy with optimistic version checks, tests and explicit integration/security gaps. Its checks were queued at the time of this checkpoint; it is not merged and OFF-005 remains Planned.
- Current primary tree scan: 947 blobs, 283 under `apps/web/`, 236 under `services/api/src/`, 156 under `services/api/test/`, 240 under `docs/`, and 59 migration files. Current path comparison: 92 shared, 855 primary-only, 403 companion-only. Path counts are not semantic parity.
- Current open PR snapshot: 68 primary PRs, all drafts; 5 companion PRs, all drafts. The backlog includes duplicate and superseded branches and requires consolidation, exact-head verification and careful subsystem reconciliation.

The repository remains a development programme, not a production-accepted university platform. Keep the 91-module acceptance ledger authoritative and do not infer completion from merged PRs, code volume, catalogue labels or green CI alone.


## 13. Follow-up delivery checkpoint — 2026-12-21 (later session)

- Companion PR #309 was merged as a documentation-only repository checkpoint. Companion main is now `7f1c8866c2fe06ac0176454081ef52cac1d68d74`. This preserves the companion repository's separate implementation history and records primary delivery status; it does not establish semantic parity.
- OFF-005 PR #861 passed all six exact-head checks (CodeQL, dependency review, TypeScript/JavaScript analysis, production API image, workspace install/typecheck/build, and required governance documents). It was marked ready and squash-merged as `ecf830029c96193bdd1b235131d8ee7a768fc7e7`. This merges the device-registration policy increment only. OFF-005 remains **Planned** pending persistent registry, challenge proof-of-possession, authorization integration, immutable audit/outbox, device UI/SDK, replica-set tests and browser acceptance.
- LRN-001 PR #862 passed all six exact-head checks (the same six gates), was marked ready and squash-merged as `34db7c07b5431777a8380ad4b8c2918a4b6bc00f`. It adds the fail-closed course-workspace capability policy, focused tests and acceptance documentation. LRN-001 remains **Planned** pending integration with trusted identity, authoritative course/offering/enrollment/instructor records, API enforcement, responsive learner/instructor UI, replica-set tenant-negative tests, browser E2E and WCAG 2.2 acceptance.
- These merges are implementation increments, not module completion. The canonical catalogue remains 91 total / 44 In progress / 47 Planned / 0 verified complete / 0 accepted unless a separately reviewed catalogue update establishes otherwise.
- Do not report the six checks as proof of end-to-end business acceptance. They validate the branch's configured CI gates only.


## 14. Live follow-up checkpoint — 2026-12-21 (repository recheck)

This addendum records a fresh GitHub recheck after the earlier follow-up entries. It does not change module acceptance status.

- Development repository: `developulms/ulms`, default branch `main`; current main commit observed: `d282927340017a030b6cba527d376b77903c55d7`.
- Companion repository: `helloinnovators4/ulms`, default branch `main`; current main commit observed: `7f1c8866c2fe06ac0176454081ef52cac1d68d74`.
- MAC-005 PR #856 was merged to development main at `235d9811f375fd85e60b6dacd374929108b81fa2`. It reconciles the already-present synthetic demo-data lifecycle foundation and its acceptance gaps. It does not complete MAC-005.
- The canonical development catalogue remains 91 total / 44 In progress / 47 Planned / 0 fully implemented and accepted / 0 verified complete. Do not increment the mainline count based on unmerged draft PRs.
- Newly observed open development drafts include PR #857 (MAD-005 financial operations metrics and alert policy foundation), #858 (LRN-002 versioned learning-content policy foundation) and #860 (OFF-004 deterministic synchronization conflict policy). Their descriptions explicitly leave API/UI integration, persistence, end-to-end or security acceptance incomplete as applicable. They are separate branches with catalogue edits and must be reconciled sequentially; do not merge competing count changes independently.
- Other open work includes MAC-003 (#844), LRN-007 frontend work (#789–#791), finance, library, communications, people, analytics, platform, offline/device and developer ecosystem slices. Review the existing draft backlog and consolidate duplicates before opening another slice.
- The recovered companion repository remains independently governed. Its documentation checkpoint PR #310 is still open; the observed commit status was pending. Do not claim it has merged or that the two repositories have semantic code parity.
- The primary repository tree currently exposes a dedicated 91-module catalogue, frontend traceability and live-acceptance registers, a global research audit, and a Phase 161 open-source research/operationalization baseline. The baseline recommends selective reuse of accessible React/Tailwind primitives and composable frontend patterns while preserving ULMS navigation, design tokens, authorization and API boundaries.

### External research refresh

- 1EdTech's standards portal groups higher-education Edu-API, LTI, CASE, QTI, Common Cartridge, Caliper Analytics, Open Badges and Comprehensive Learner Record. Map these to explicit ULMS adapters and conformance tests; do not claim certification merely because an adapter exists: https://standards.1edtech.org/ and https://www.1edtech.org/specifications.
- QTI 3.0 provides exchange for assessment items, tests, usage data and results, with accessibility support: https://www.imsglobal.org/spec/qti/v3p0/impl/.
- Open edX's current architecture documents stable API boundaries, independently deployed applications and React micro-frontends; its 2026 impact material highlights composable frontend, plugin slots, documented APIs and flexible permissions. These are patterns to benchmark, not a reason to replace ULMS's approved NestJS/Fastify/MongoDB-native backend: https://docs.openedx.org/en/latest/developers/references/developer_guide/architecture.html and https://openedx.org/wp-content/uploads/2026/11/2026-Digital-Impact-Report.pdf.
- Canvas's API documentation now points developers to the Instructure Developer Documentation Portal and includes REST/OpenAPI-oriented documentation. Maintain provider-neutral versioned adapters rather than coupling ULMS domain services to Canvas-specific contracts: https://developerdocs.instructure.com/services/canvas.
- WCAG 2.2 remains the W3C Recommendation to use as the accessibility target for new and updated interfaces: https://www.w3.org/TR/WCAG22/.
- The EU AI Act consolidated EUR-Lex text is dated 27 July 2026 and records phased application dates. ULMS AI features need an inventory, intended-purpose/risk classification, human oversight, transparency, logging and data-protection review; this research note is not a legal compliance assessment: https://eur-lex.europa.eu/eli/reg/2024/1689.
- OWASP ASVS 5.0 is a current security verification reference for web applications and services, including OAuth/OIDC controls: https://github.com/OWASP/ASVS.
- MongoDB retryable writes require a replica set or sharded cluster; transaction commit/abort retry behavior must be distinguished from individual writes inside a transaction. Preserve replica-set integration tests and explicit idempotency/outbox handling: https://www.mongodb.com/docs/manual/core/retryable-writes/.
- OpenTelemetry defines traces, metrics, logs and baggage as observability signals. MAD must consume measured, correlated telemetry with freshness and source attribution rather than synthetic operational claims: https://opentelemetry.io/docs/concepts/signals/.

### Immediate execution controls

1. Keep the 91-module catalogue as the only count authority; update catalogue, frontend traceability, acceptance register, README and audit together when a module's state genuinely changes.
2. Continue all active module branches in parallel only where dependencies permit; avoid duplicate/superseded drafts and reconcile shared catalogue files before merge.
3. Prioritize whole-project frontend operationalization: connect each workspace to a real authenticated tenant-scoped API; provide role/permission-aware controls and loading, empty, error, unavailable and conflict states; add responsive and WCAG 2.2 checks.
4. For every vertical slice, require server-side authorization, MongoDB persistence/transactions where applicable, audit/outbox, tenant-negative tests, browser tests, exact-head CI and acceptance documentation.
5. Keep modules Planned or In progress until all applicable acceptance evidence exists. No current evidence supports a verified-complete or production-accepted module count above zero.

- The European Student Card Initiative and Erasmus Without Paper provide an important European higher-education mobility integration target: institution-controlled student mobility systems exchange records through a secure network, while the European Student Card supports student-status verification. Treat EWP/ESC as opt-in institution-level adapters with explicit consent, purpose, data minimisation and partner authorization: https://erasmus-plus.ec.europa.eu/european-student-card-initiative and https://erasmus-plus.ec.europa.eu/european-student-card-initiative/ewp.
- GDPR remains the core EU personal-data processing framework; map controller/processor roles, lawful purposes, data-subject rights, retention, access controls, processor agreements and cross-border transfer requirements to each institutional tenant and integration: https://eur-lex.europa.eu/eli/reg/2016/679/oj/eng/.
- ISO 21001:2025 is the current second edition for educational-organization management systems. Use it as a process/governance requirements reference for institutional quality, learner focus, continual improvement and evidence management, not as a claim of ULMS certification: https://www.iso.org/standard/21001.


## 15. Global research refresh — 21 December 2026

This refresh incorporates current official standards and platform documentation. It is a design and compliance research baseline, not evidence that ULMS is certified or that every adapter has shipped.

### Higher-education interoperability and credentials

- **Edu-API** is the primary 1EdTech higher-education enterprise-data interoperability target for organizations, courses, enrollments and outcomes across SIS/LMS/campus applications. Define canonical ULMS resource mappings, OAuth/OIDC trust, tenant/organization scoping, version negotiation and conformance fixtures.
- **LTI 1.3 / LTI Advantage** is the secure launch and learning-tool integration target. Implement issuer/client registration, OIDC login initiation, signed JWT validation, OAuth2 service tokens, deployment/context/role mapping, Assignment and Grade Services, Names and Roles Provisioning, deep linking and privacy controls. Never trust launch claims without signature, audience, issuer, deployment and nonce validation.
- **QTI** for item/test/result exchange; **CASE** for competency and standards frameworks; **Common Cartridge** for learning package portability; **Caliper** for event semantics; **Open Badges 3.0** and **Comprehensive Learner Record** for portable achievement/credential evidence.
- 1EdTech explicitly distinguishes publishing a specification from certification: ULMS must not claim conformance until it has completed the applicable 1EdTech certification process. Sources: https://standards.1edtech.org/, https://www.1edtech.org/standards/edu-api, https://standards.1edtech.org/lti/, https://www.1edtech.org/specifications, https://www.imsglobal.org/spec/ob/v3p0.

### European higher-education integration and regulation

- **Erasmus Without Paper (EWP)** is an institution-to-institution network for secure digital exchange of Erasmus mobility data. Treat EWP as an opt-in institutional adapter with partner discovery/registration, API authentication, mobility agreement and nomination workflows, idempotent message processing, audit, retry/reconciliation and data minimisation. EWP participation is an institution-level integration, not an individual user sign-up. Source: https://erasmus-plus.ec.europa.eu/european-student-card-initiative/ewp.
- **GDPR** controls personal-data processing: document controller/processor roles, purpose and lawful basis, minimisation, retention, access and correction rights, processor agreements, security and transfer safeguards. Apply these requirements to tenant data, analytics, identity, learning records, AI features and external providers. Source: https://eur-lex.europa.eu/eli/reg/2016/679/oj/eng/.
- **EU AI Act** timing must be tracked against the current amended implementation timeline, not a stale generic summary. The European Commission reports that the AI Omnibus entered into force 27 July 2026; transparency provisions and applicable enforcement milestones start 2 August 2026, while certain high-risk Annex III system rules are scheduled for 2 December 2027 and high-risk AI embedded in regulated products for 2 August 2028. ULMS must inventory each AI use case and intended purpose, determine whether it is an education high-risk use, retain human oversight and transparency, and obtain specialist legal review before deployment. Source: https://digital-strategy.ec.europa.eu/en/policies/regulatory-framework-ai and https://ai-act-service-desk.ec.europa.eu/en/ai-act/timeline/timeline-implementation-eu-ai-act.
- **ISO 21001:2025** can inform educational-organization management, learner focus, evidence and continual-improvement processes; it is not a substitute for institution-specific accreditation or a claim of ULMS certification. Source: https://www.iso.org/standard/21001.

### Accessibility and application security

- **WCAG 2.2** is the W3C-recommended target for new and updated ULMS experiences. Include keyboard operation, visible/focused controls, focus not obscured, target size, accessible authentication, error identification, labels/instructions, status announcements, reflow, contrast and screen-reader testing. Accessibility acceptance must cover real role-based workflows, not only component snapshots. Source: https://www.w3.org/TR/WCAG22/.
- **OWASP ASVS 5.0.0** (stable release, 30 May 2025) should become a traceable verification baseline for web/API controls. Map relevant requirements to authentication, session, authorization, input/output validation, file handling, cryptography, API security, logging and configuration. Use risk-appropriate verification levels and retain evidence; passing a scanner alone is not ASVS verification. Source: https://asvs.owasp.org/.
- Threat model cross-tenant access, tenant-switch cache leakage, object-level authorization, webhook replay, privilege escalation, file upload abuse, secrets exposure, session fixation, event poisoning, SSRF, unsafe AI tool use and supply-chain compromise. Require negative tests at HTTP and worker boundaries.

### Learning-platform and frontend architecture benchmarks

- Open edX's current architecture documents stable APIs between platform components and a mix of core platform services, independently deployed applications and React micro-frontends. Its accepted OEP-65 frontend-composability decision is a useful reference for independently composed frontend capability boundaries. Use the pattern to keep ULMS workspaces independently maintainable while preserving one ULMS shell, design system, authorization model and NestJS/Fastify API contracts; do not copy its Django/Python backend or assume its licensing permits source reuse. Sources: https://docs.openedx.org/en/latest/developers/references/developer_guide/architecture.html, https://docs.openedx.org/en/latest/developers/concepts/platform_overview.html, https://docs.openedx.org/projects/openedx-proposals/en/latest/architectural-decisions/oep-0065-arch-frontend-composability.html.
- Compare Canvas, Moodle and other LMS products at the workflow level: course design, learner navigation, assessments, grading, discussion, analytics, integrations, plugin lifecycle, localization, accessibility and administration. Keep ULMS-owned domain semantics and a provider-neutral adapter boundary. Do not equate feature parity or a familiar screen with an operational implementation.

### MongoDB, reliability and observability

- MongoDB multi-document transactions provide ACID semantics for operations spanning multiple documents/collections, while single-document writes are atomic. Use transactions where business invariants cross documents; prefer schema design and bounded aggregates where transactions are unnecessary.
- Retryable writes require replica-set or sharded topology. Transaction commit/abort retries are distinct from writes inside a transaction, which are not individually retryable. Add idempotency keys, unique constraints, explicit transaction retry handling and transactional outbox/inbox processing; never assume retryWrites alone makes a business operation exactly-once. Sources: https://www.mongodb.com/docs/manual/core/transactions/ and https://www.mongodb.com/docs/manual/core/retryable-writes/.
- **OpenTelemetry** should standardize correlated traces, metrics and logs across API, workers, integrations and UI-facing services. MAD indicators need source attribution, measurement windows, freshness, sample sufficiency and clear unknown states; never render missing telemetry as healthy or manufacture operational values. Source: https://opentelemetry.io/docs/concepts/signals/.

### PWA, offline and device engineering

- Keep the installable PWA shell separate from offline business-data readiness. Service-worker cache must exclude authenticated API responses unless a deliberately designed, encrypted, user/tenant-partitioned offline store exists.
- IndexedDB records need tenant/user/device ownership, schema version, expiry, encryption/key lifecycle, mutation IDs, idempotent replay, conflict state and revocation behavior. Offline support must not cache privileged or sensitive records by default.
- Background Sync is an enhancement, not a guaranteed cross-browser execution mechanism. Provide foreground retry, connectivity state, durable outbox and explicit pending/conflict UI. Test browser termination, quota pressure, stale sessions, tenant switching, revoked devices and repeated delivery.

### Implementation implications and prioritised research backlog

1. Build an interoperability adapter registry with versioned provider contracts and certification/conformance evidence.
2. Finish role-specific frontend vertical slices against real tenant-scoped APIs, with WCAG 2.2 acceptance.
3. Map ASVS controls to API, UI, worker, integration and infrastructure tests.
4. Implement GDPR data inventory, retention, subject-rights workflows and processor/provider registers.
5. Establish AI inventory, risk classification, transparency, human oversight and model/provider governance before AI features are enabled.
6. Make MongoDB replica-set tests, transaction retry/idempotency and outbox/inbox acceptance mandatory for business-critical writes.
7. Make MAD consume OpenTelemetry-backed measurements with freshness and unknown states.
8. Complete offline-device lifecycle and data protection separately from PWA shell installability.
9. Preserve a license/source register for every third-party dependency and copied file; verify exact versions, transitive licenses, notices and security advisories.

Research links and standards are subject to change. Recheck the official specification and applicable legal text when implementing each adapter or control.


## 16. Cross-repository status-register verification — 21 December 2026

- Development repository documentation reconciliation is in PR #863. Its latest exact-head run has Dependency Review and Repository Governance completed successfully; ULMS CI and CodeQL were still in progress at the time of this check.
- Original repository reconciliation is in PR #311. All 91 module IDs were matched across its catalogue mirror, frontend traceability matrix and live-acceptance register. The initial CI run exposed two stale integrity-test expectations (13/78); both assertions were corrected to the canonical 44/47 split. Fresh CodeQL, repository governance, ULMS CI and dependency audit runs were queued on the corrected exact head. Do not claim the original PR passes until those runs complete.
- The original repository's PR #310 remains a separate prior delivery checkpoint; PR #311 is the new catalogue/status-register reconciliation. Do not treat either documentation PR as code parity or a module implementation increment.
- The canonical development catalogue remains the sole current status authority: 91 modules, 44 In progress, 47 Planned, 0 verified complete. Both repositories' 91 acceptance values remain Not verified.


## 18. Post-audit reconciliation — 21 December 2026

The primary repository has since merged PR #867 at commit `dd119a49f14b1fa101f07f360a8977fce2fcc83c`. This advances **LRN-003 — Learning activities and resources** from Planned to In progress with a tested pure policy foundation for draft validation, availability windows and fail-closed learner/staff completion transitions. It does not complete tenant-scoped activity APIs, MongoDB persistence/migrations/indexes, publication, a per-learner completion ledger, audit/outbox, integrated learner/instructor UI or live acceptance.

The corrected primary catalogue now has **91 modules: 45 In progress, 46 Planned, 0 accepted and 0 verified complete** after the LRN-003 merge and before the subsequent ACA-008 catalogue reconciliation. The Learning operations workstream is now 4 In progress / 4 Planned. LRN-003 has been removed from the Planned list and added to the In-progress list. The frontend catalogue mirror, integrity tests, traceability matrix and acceptance register must reflect the same split; all 91 whole-module live-acceptance states remain Not verified.

The initial audit sections above retain dated observations where useful; this amendment is the current status authority after PR #867. The companion repository remains a separate codebase at main commit `df7ea16f9cca66e66261ccd9d9f889bc95e98bef`; no parity or automatic cross-repository propagation is implied by the primary merge.


## 19. Live ecosystem and repository recheck — 21 December 2026, 18:08 UTC+03:00

This recheck was performed against the connected GitHub repositories and current authoritative external standards. It supersedes any earlier live-state statement where the underlying repository has since advanced.

### 19.1 Primary repository and canonical module status

- Primary repository: `developulms/ulms`, default branch `main`.
- Main commit observed: `16c6f41e1439e2e7719f29219d43573886a9624e` (2026-12-21 13:51:43 UTC; commit message: `docs: reconcile 91-module status after LRN-003 merge`).
- Canonical catalogue: 91 distinct atomic module rows, independently counted from `docs/modules/catalog.md`.
- Current primary `main` split at this snapshot: **45 In progress / 46 Planned / 0 accepted / 0 verified complete**. PR #869 proposes a synchronized **47 / 44** catalogue correction but is not merged.
- The 91-module frontend catalogue and live-acceptance register remain evidence-gated. No module is promoted to complete merely because it has a policy foundation, open PR, UI shell, isolated test or merged increment.
- Main commit checks observed: Required governance documents, workspace install/typecheck/build, and TypeScript/JavaScript analysis all completed successfully. These checks do not establish production acceptance.

### 19.2 Active delivery branches and exact-head evidence

- Development repository open-pull-request endpoint returned **69 open pull requests** (69 draft; 0 non-draft) at this recheck. All remain draft; none is eligible for the standing non-draft merge rule. The count is a point-in-time snapshot and must be refreshed before later merge decisions.
- PR #868, COM-005 communication preferences, is open and draft, with GitHub reporting mergeable=true. Its observed head is `803f6bc4c21d88b46a0424d990c58f79046b4ab3`. All five workflow runs completed successfully: ULMS continuous integration, repository governance, dependency review, CodeQL and API container-image build. This is a tested persistence/API increment, not a complete COM-005 module; responsive preference UI, real channel dispatch, consent/version history and broader acceptance remain outstanding.
- PR #860 advances OFF-004 conflict policy; its policy foundation is not a durable synchronization engine or completed conflict-resolution workflow.
- PR #858 advances LRN-002 content metadata/lifecycle policy; persistence, object storage, malware scanning, audience authorization and the workspace remain outstanding.
- PR #857 advances MAD-005 financial metric evaluation; live source ingestion, persisted trends, dashboard visualization and alert delivery remain outstanding.
- PR #846 (ACA-008 timetable workspace/API/persistence), PR #856 (MAC-005) and PR #867 (LRN-003) are merged. ACA-008 is now correctly classified In progress; its registry, term-dependency, replica-set race, cross-tenant and accessible browser acceptance gaps remain open. Their contributions remain partial module foundations and do not change the zero-verified count.
- Draft PRs remain drafts where integration or acceptance is incomplete. Do not merge a stale or conflicting branch simply because one earlier workflow run passed.

### 19.3 Companion repository and parity control

- Companion repository: `helloinnovators4/ulms`, default branch `main`, observed main commit `df7ea16f9cca66e66261ccd9d9f889bc95e98bef`.
- The two repositories remain structurally and semantically divergent. Their path conventions differ (`docs/` versus `DOCS/`), as do their package/workspace layouts, frontend and backend trees, migration histories and test organization.
- Companion PR #310 (delivery checkpoint) is still open/draft and is based on an earlier main SHA. Reconcile its base and refresh its contents before any merge decision.
- Preserve both repositories' unique security, Gradebook, MAC/MAD, academic, frontend and acceptance evidence. Never overwrite one repository wholesale or equate matching paths with equivalent behavior.

### 19.4 Global standards refresh and actionable implications

The following primary references were rechecked:

- 1EdTech standards catalogue: https://standards.1edtech.org/ — use Edu-API, LTI, OneRoster, QTI, Caliper, Open Badges and CLR as versioned adapter/contract candidates; claim conformance only after the relevant certification process.
- LTI 1.3: https://www.1edtech.org/standards/lti — use OAuth 2.0/OIDC-based secure tool launch and grade/service exchange for external learning tools.
- OneRoster 1.2: https://standards.1edtech.org/oneroster/specifications/standards/v1p2 — use for compatible roster, course, membership and grade exchange where the institutional context fits.
- QTI 3.0: https://www.imsglobal.org/spec/qti/v3p0/impl — use for portable assessment item/test interchange and accessibility-aware assessment workflows.
- WCAG 2.2 Recommendation: https://www.w3.org/TR/WCAG22/ — apply keyboard, focus, target-size, authentication, reflow, labels, status and assistive-technology checks to complete role-based journeys.
- OWASP ASVS 5.0.0: https://asvs.owasp.org/ — map relevant security requirements to API, UI, worker, file, integration and infrastructure verification; a scanner result alone is not ASVS verification.
- European Commission GDPR principles: https://commission.europa.eu/law/law-topic/data-protection/information-business-and-organisations/principles-gdpr_en — map purpose, minimization, transparency and storage limitation to data inventory, retention, export and subject-rights workflows.
- MongoDB transactions: https://www.mongodb.com/docs/manual/core/transactions/; schema validation: https://www.mongodb.com/docs/manual/core/schema-validation/; change streams: https://www.mongodb.com/docs/manual/changestreams/ — apply transactions only where cross-document invariants require them, strict validators for established schemas, and change streams for durable event consumers with idempotency and recovery.
- OpenTelemetry signals: https://opentelemetry.io/docs/concepts/signals/ — standardize traces, metrics and logs; MAD must display source, window, freshness and unknown states instead of inventing healthy values.
- Open edX architecture: https://docs.openedx.org/en/latest/developers/references/developer_guide/architecture.html — benchmark stable service contracts and composable frontends without copying its backend or weakening the ULMS unified shell and authorization model.

### 19.5 Next execution controls

1. Keep the 91-module catalogue as the only module-count authority and reconcile every status mirror on the same commit.
2. Advance all 16 workstreams in parallel, prioritizing shared identity/tenant/MongoDB/outbox dependencies while continuing independent frontend and domain vertical slices.
3. For each module, track policy, persistence, authenticated API, authorization, audit/outbox, UI, integration, tests, documentation and live acceptance separately.
4. Rebase stacked branches and resolve shared migration/catalogue conflicts before exact-head CI; keep PRs draft until their stated integration and acceptance boundaries are satisfied.
5. Continue targeted original/development repository reconciliation. Preserve distinct package managers, paths, source history, unique tests and security controls.
6. Treat green CI as code-level evidence only. Production readiness still requires real IdP, replica-set and tenant-negative HTTP tests, browser accessibility journeys, worker recovery, backup/restore and deployment signoff.

This recheck is a documentation update only. It does not claim that code was merged, that production acceptance was performed, or that the two repositories are synchronized.


### 19.6 ACA-008 catalogue-to-code reconciliation

PR #846 merged the timetable workspace, tenant-scoped API, migration 0052 and deterministic conflict engine at `8d5563140495a69942f2e9833b5664af3909e6bf`. The previous Planned label was stale. The synchronized canonical catalogue, frontend traceability, live-acceptance register and coverage matrix now classify ACA-008 as **In progress**, with all whole-module acceptance still **Not verified**. The resulting 91-module split after ACA-008 is **46 In progress / 45 Planned / 0 verified complete**. The remaining gaps are authoritative room/staff/cohort registry validation, academic-term dependency integration, history/cancellation lifecycle, timezone/DST exceptions, replica-set race and cross-tenant HTTP tests, permission fixtures and accessible browser E2E.


### 19.7 OFF-001 PWA catalogue-to-code reconciliation

The primary repository already merged PR #424 at `2300873968769ccffd57483826171e75963e452e`, delivering the standalone installable PWA shell, manifest, service worker, application asset precache, API cache boundary, native install lifecycle and update/offline-ready prompts. The previous Planned label was stale. The synchronized canonical catalogue, frontend traceability, live-acceptance register and coverage matrix now classify OFF-001 as **In progress**. The resulting programme count is **47 In progress / 44 Planned / 0 accepted / 0 verified complete**. Browser/device installability, offline-startup E2E, service-worker upgrade/rollback recovery and accessible install/update states remain acceptance gates; OFF-002 and OFF-003 remain separate.


## 20. Global standards refresh — 2026-12-21

This refresh distinguishes ratified standards from drafts and from implementation claims. ULMS must implement only the relevant profiles and record conformance evidence; listing a standard here does not mean ULMS is certified or compliant.

### 20.1 Higher-education interoperability

- **1EdTech Edu-API** is the higher-education academic-enterprise exchange standard for organizations, courses, enrolments and outcomes across SIS, LMS and campus applications. Prioritize this for ULMS-to-ULMS and external SIS integration.
- **LTI 1.3 and LTI Advantage** remain the secure learning-tool launch and service integration baseline. Plan Assignment and Grade Services, Names and Role Provisioning Services, and Deep Linking as separately testable capabilities.
- **OneRoster 1.2** is valuable for roster and gradebook interchange, but 1EdTech describes it primarily as a K–12 standard; do not make it the sole higher-education integration model.
- **QTI 3.0** is the assessment interchange target for item banks, tests, results and accessible assessment delivery.
- **CASE 1.1** supports exchange and alignment of competencies, learning outcomes, frameworks, rubrics and criteria.
- **Caliper Analytics 1.2** should inform a versioned learning-event vocabulary and analytics ingestion contract.
- **Common Cartridge 1.4** is listed by 1EdTech as Candidate Final; treat it as an interoperability candidate pending final status and partner requirements, not as a finalized conformance commitment.
- **Comprehensive Learner Record / Open Badges** and W3C Verifiable Credentials provide a path for portable learner achievements and credentials. W3C Verifiable Credentials Data Model 2.0 is a Recommendation (15 May 2025); the 2.1 work visible in the December 2026 W3C reports is a Working Draft, not a Recommendation. Keep VC 2.0 as the stable baseline and isolate version upgrades behind credential adapters.

### 20.2 Security and trust

- Use **OWASP ASVS 5.0.0** (stable, published 30 May 2025) as a requirement-level application security verification catalogue. Map applicable requirements to APIs, frontend, integrations, platform administration and evidence.
- Apply **NIST SP 800-207 Zero Trust** concepts: no implicit trust from network location; authenticate and authorize subjects and workloads; continuously evaluate context and protect each service boundary.
- Keep OIDC/OAuth authorization code with PKCE, short-lived access, refresh-token rotation/reuse detection, workload identities, least privilege, secret rotation, immutable audit evidence and explicit tenant context as testable controls.
- Add supply-chain controls: pinned dependencies, lockfile integrity, SBOM, provenance/attestations, signed releases where feasible, dependency review and vulnerability response SLAs.

### 20.3 EU privacy, accessibility and governance

- GDPR applies to organizations established in the EU and to relevant processing of people in the EU. Map the seven principles—lawfulness/fairness/transparency, purpose limitation, data minimisation, accuracy, storage limitation, integrity/confidentiality and accountability—to product requirements and operational evidence.
- Provide data-subject workflows: access/export, rectification, erasure where legally applicable, restriction, portability, objection, retention and legal holds. Academic-record retention and erasure must be governed by lawful basis and jurisdiction-specific retention rules, not a universal delete button.
- Use **WCAG 2.2** as the frontend accessibility target. Add keyboard-only journeys, focus visibility/order, target size, labels, error identification, screen-reader announcements, contrast and zoom/reflow to workspace acceptance.
- Regulatory applicability must be assessed per institution, country, legal role and service. Do not claim NIS2 or any other regulatory compliance from generic security controls alone.

### 20.4 MongoDB production reliability

- MongoDB multi-document transactions require a replica set or sharded deployment; standalone MongoDB is not an acceptable production acceptance environment for transactional workflows.
- Validate replica-set behaviour with majority write concern, journaling, failover/retry semantics, transaction duration/size limits, idempotency, duplicate delivery and outbox recovery.
- Explicitly create and test indexes; design tenant-prefixed unique constraints and query predicates; use schema validation where appropriate; test migration rollback/forward compatibility and backup/restore.
- Keep transactional outbox writes in the same transaction as domain changes; delivery remains at-least-once, so consumers must be idempotent and maintain deduplication state.

### 20.5 Architecture decisions and implementation implications

1. Build a versioned **Edu-API/LTI integration gateway** with provider adapters, tenant-scoped credentials, allow-listed redirects, signed launch validation, replay protection, rate limits and audit.
2. Build an **academic data exchange layer** with canonical ULMS identifiers, mapping registries, versioned schemas, reconciliation reports, retry/dead-letter handling and import/export previews.
3. Build a **portable credentials service** with issuer/holder/verifier roles, credential status/revocation, privacy-minimised presentations, key lifecycle and audit; keep cryptographic formats pluggable.
4. Build a **learning event pipeline** that normalizes Caliper-compatible events, enforces tenant boundaries, supports consent/purpose controls and exposes governed analytics to MAD.
5. Turn GDPR, WCAG 2.2 and ASVS into traceable acceptance requirements in the 91-module register; do not use generic checklists as a substitute for module-level tests.
6. Extend MongoDB acceptance to replica-set failover, concurrency, tenant-crossing negatives, majority durability, outbox recovery and tested restore procedures.

### 20.6 Primary sources checked

- 1EdTech standards portal: https://standards.1edtech.org/
- LTI and LTI Advantage: https://www.1edtech.org/standards/lti
- 1EdTech specifications catalogue: https://www.1edtech.org/specifications
- QTI 3.0 implementation guide: https://www.imsglobal.org/spec/qti/v3p0/impl/
- CASE 1.1 implementation guide: https://www.imsglobal.org/spec/CASE/v1p1/impl/
- OWASP ASVS 5.0: https://asvs.owasp.org/
- NIST Zero Trust Architecture: https://csrc.nist.gov/pubs/sp/800/207/final
- WCAG 2.2: https://www.w3.org/TR/wcag/
- European Commission GDPR principles: https://commission.europa.eu/law/law-topic/data-protection/information-and-business-organisations/principles-gdpr_en
- W3C Verifiable Credentials 2.0: https://www.w3.org/TR/vc-data-model/
- W3C VC 2.0 Recommendation announcement: https://www.w3.org/news/2025/the-verifiable-credentials-2-0-family-of-specifications-is-now-a-w3c-recommendation/
- MongoDB transaction production considerations: https://www.mongodb.com/docs/manual/core/transactions-production-consideration/
- MongoDB production development checklist: https://www.mongodb.com/docs/manual/administration/production-checklist-development/

Research source status checked on 2026-12-21. Standards version/status must be rechecked before a conformance claim or procurement commitment.


## 21. Live dual-repository path reconciliation — 2026-12-21

Both repositories are reachable through their separately authorized GitHub connections. The recovered repository is no longer a 404. Neither repository may be treated as a disposable mirror.

### 21.1 Main-branch snapshot

- helloinnovators4/ulms main: df7ea16f9cca66e66261ccd9d9f889bc95e98bef, 520 tree entries, last pushed 2026-12-21T15:24:05Z. Its latest commit synchronizes original 91-module status registers (#311).
- developulms/ulms main: 16c6f41e1439e2e7719f29219d43573886a9624e, 1,021 tree entries. Its latest main commit reconciles 91-module status after LRN-003.
- Exact path comparison at these main snapshots: 104 shared paths, 416 companion-only paths, 917 primary-only paths. These are repository tree path counts, not code-equivalence or feature-completion counts.
- The companion repository has 486 paths under the sampled application/source/docs path prefixes; the primary repository has 806 under the same prefixes. These counts include different layouts and are not directly comparable as functional module totals.
- The companion repository's uppercase DOCS/ contains original phase and requirement evidence, including implementation phases 01–98, gradebook/replica-set hardening records, MAC/MAD, offline synchronization contracts, visual architecture, workstream execution records and source traceability artefacts. Preserve and disposition these deliberately.
- The primary repository has a substantially larger current modular frontend/API/docs tree, including later phase records, expanded frontend workspaces, module catalogue tests, timetable and newer operational slices.

### 21.2 Safe reconciliation rules

1. Do not copy entire repositories or overwrite either main branch based on file counts.
2. Keep helloinnovators4/ulms as the recovered source of historical requirement, phase and original visual evidence until each artifact has a recorded disposition.
3. Keep developulms/ulms as the active development target for the current 91-module programme and whole-project frontend work, subject to explicit reconciliation.
4. For each companion-only artifact, classify it as unique requirement/evidence to migrate; superseded historical record to preserve; duplicate to cross-link; or obsolete/conflicting content requiring domain decision.
5. For source files with matching paths, compare blob contents and commit ancestry before choosing a canonical implementation. Shared paths do not guarantee identical content.
6. Reconcile module status against merged code and acceptance evidence, not the companion's historic 44/47 snapshot. The primary `main` baseline is 45/46; PR #869 proposes 47/44 and remains unmerged.
7. Keep both visual documentation collections distinct: master ULMS Visual Architecture and 91 Modules Programme visuals, including MAC, MAD and PWA/offline/device diagrams.

### 21.3 Current blocker

The exact path comparison proves repository reconciliation is not complete. A semantic file-by-file inventory, source-ID/requirement mapping, implementation provenance review and safe migration PRs are still required. No claim is made that the 416 companion-only paths have been migrated or that the 917 primary-only paths have been backported.


## 22. Parallel module delivery stack recheck — 21 December 2026

This section records a targeted review of active planned-module delivery branches. It supplements the 91-module programme and does not change whole-module acceptance.

### Communications workstream

- **COM-001** has three distinct draft slices:
  - PR #759: frontend command/response contract and validation.
  - PR #761: tenant-scoped announcement lifecycle API, MongoDB migration, transactional outbox and conditional replica-set HTTP coverage. Its recorded head still had CodeQL and ULMS CI in progress and the API image pending; scheduled publication worker, audience resolution/fan-out, permission provisioning and full integration remain open.
  - PR #766: authenticated notice workspace, stacked on #761; it explicitly does not claim that scheduled publication or recipient delivery is operational.
- **COM-002** has two overlapping draft approaches (#688 and #691). #688 introduces tenant-owned role-based segments and estimated membership counts. #691 introduces explicit role/cohort/user selectors for draft notices. These branches must be reconciled into one canonical audience model; do not merge both migration 0057 implementations independently. Recipient membership resolution, consent/preferences enforcement and dispatch-time exclusion tests remain mandatory.
- **COM-004** PR #720 starts localized templates with pure policy validation, BCP 47 locale normalization, declared/required placeholder checks, bounded scalar plain-text rendering, a local-only composer and focused tests. It does not yet persist templates, provide immutable version history, approval APIs, RBAC/ABAC, audit/outbox or delivery integration.
- **COM-005** is already an in-progress tenant preference foundation; COM-003 is the in-app inbox/outbox foundation. COM-001/002/003/004/005 must be integrated so audience rules, consent/preferences, localization, delivery receipts and idempotent retries are enforced together.

### Other parallel slices observed

- **LIB-001/LIB-002:** catalog workspace and digital-resource work are active draft streams. Physical holdings/copy inventory, provider entitlement verification, licensed-resource access and browser/replica-set acceptance remain open.
- **OFF-004:** two draft branches represent overlapping deterministic synchronization conflict-policy work. Consolidate before accepting either as canonical. Never apply generic last-write-wins to grades, transcripts, financial ledgers or identity data.
- **Learning, finance, people, analytics, platform and operations:** the wider 91-module backlog already contains concurrent draft work. Reconcile dependencies, migration numbers, catalogue changes and acceptance records before stacking or merging.

### Required merge discipline

1. Treat the canonical catalogue on the target branch as the status authority; do not count draft branch catalogue edits as mainline changes.
2. Before merging stacked PRs, inspect base/head ancestry, overlapping file paths, migration identifiers, route registrations, permission names and duplicate catalogue assertions.
3. Run exact-head CI after the final rebase and integration; earlier green checks do not transfer to a changed head.
4. Keep each module In Progress until tenant isolation, authorization, persistence, audit/outbox, negative tests, frontend E2E and accessibility acceptance are evidenced.
5. Close or supersede duplicate drafts only after their unique changes have been preserved in the canonical branch.



## 23. Exact-head PR and parallel delivery gate recheck — 21 December 2026

### PR #869 — catalogue and ecosystem research reconciliation

- Current head: `c8a42cb9fd91dd629bdc5d68378c32e01d822530`.
- Current base: `main` at `16c6f41e1439e2e7719f29219d43573886a9624e`.
- GitHub reports the PR open, draft, mergeable and clean.
- Exact-head pull-request workflow runs were rechecked for this SHA: ULMS continuous integration, CodeQL, Dependency review and Repository governance all completed successfully.
- The PR contains 10 changed files, including canonical frontend catalogue data, catalogue integrity tests, module catalog mirrors, frontend coverage/traceability records and this research audit.
- It corrects ACA-008 and OFF-001 to In progress with explicit partial-scope and remaining-acceptance descriptions. The branch total is 47 In progress / 44 Planned. The primary main branch remains unchanged at 45 / 46 until this PR is accepted and merged.
- Despite green exact-head checks and a clean mergeability state, this PR is still marked draft. It has not been merged and must not be reported as a mainline change.

### COM-004 — implementation branch integration blocker

- PR #720 is an open draft with 18 commits, 13 changed files and a current branch head of `c89f36b31590181c9ad466d8f296d0a5047c59d6`.
- GitHub currently reports `mergeable: false` and `mergeable_state: dirty`. The branch therefore cannot be treated as merge-ready; its code must be rebased/reconciled against the current mainline and exact-head checks rerun.
- The recorded slice includes localized-template validation/rendering policy, focused tests and a local-only communications composer. It remains partial: no tenant-scoped persistence, immutable version storage, approval/publication APIs, RBAC/ABAC, audit/outbox, or end-to-end integration with COM-001/002/003/005.
- Do not close this draft or discard its unique work. First preserve its changes, reconcile overlapping frontend/API/catalogue edits and migration/route registrations against current main, then validate the resulting branch.

### Delivery control

1. Keep the 91-module mainline catalogue as the status authority until a reviewed PR is merged.
2. Keep draft PR evidence separate from merged implementation evidence.
3. Treat green CI as commit-scoped verification, not whole-module acceptance.
4. Prioritize a safe COM-004 rebase and integration plan, while parallel streams continue on their own dependency-safe branches.
5. The next functional acceptance increments must connect template policy to tenant-scoped persistence, authorization, immutable versioning, audit/outbox and preference/audience-aware delivery; a composer preview alone is not operational template management.


## 24. Follow-up exact-head verification — 21 December 2026

This addendum supersedes the live-head fields in section 23 where they have changed; section 23 remains a dated historical snapshot.

### PR #869 current recheck before this addendum
- Branch: `docs/live-ecosystem-recheck-2026-12-21`; current head at recheck: `e4c4206357131979928f472480f0dccf90faf8c0`.
- Base: `main` at `16c6f41e1439e2e7719f29219d43573886a9624e`; compare reports 28 commits ahead and 0 behind.
- GitHub reports the PR open, draft and mergeable.
- Exact-head workflow state at this recheck: Repository governance, Dependency review and CodeQL succeeded; ULMS continuous integration was still in progress. Do not describe the current head as 4/4 passed until that run completes successfully.

### COM-005 follow-up correction
- PR #868 branch `feat/com-005-persisted-communication-preferences` received a small frontend copy correction at commit `49a9f70840fd515ef93144c48a958b9c629fe411`: removed duplicated wording in the notification-delivery disclaimer.
- The PR remains open, draft and mergeable. No workflow runs or combined status were returned for this new head at the time of this recheck; exact-head CI remains pending.
- This is a wording correction only. It does not add a new COM-005 capability or change module acceptance.

As always, checks are commit-specific; a subsequent commit requires a fresh exact-head verification.


## 25. COM-005 tenant-scoped preferences integration repair — 21 December 2026

- Existing draft PR #868 contains a substantive COM-005 implementation: authenticated self-service read/update API, trusted tenant/subject identity, strict tenant-owned MongoDB collection and unique tenant/subject index, mandatory system in-app channel, optimistic concurrency, transaction-bound outbox event, migration/service tests and a responsive authenticated preferences panel.
- Its exact recorded CI failure was isolated to one frontend test assertion: the existing notification workspace test expected the phrase "Email, SMS, push delivery", while the new panel update had changed that explanatory copy. Typecheck and build passed; 618 of 619 frontend tests passed. This is a wording/test-contract mismatch, not evidence that the API or MongoDB migration failed.
- A clean branch, `feat/com-005-preferences-rebased-20261221`, was created from the post-PR-871 mainline. The implementation and tests were transplanted without rewriting the earlier draft. The notification workspace copy was repaired to state that preferences are saved but are not yet enforced by dispatch adapters.
- The branch catalogue proposal now records 49 In progress / 42 Planned / 0 verified complete. Main remains 48 / 43 until the new PR is accepted and merged.
- Remaining COM-005 acceptance: apply preferences in every notification dispatch adapter, verified recipient and provider consent handling, consent/version history, data export/erasure workflows, replica-set HTTP tenant-negative tests, browser/accessibility acceptance and deployed permission/outbox verification.
- Do not close or discard PR #868 until the new branch's full test/security results are green and unique changes have been confirmed preserved.


## 26. Mainline merge and global research currency — 21 December 2026

### Verified mainline state

- Primary repository: `developulms/ulms`; mainline now includes the successful merge of PR #869 (ecosystem research/catalogue reconciliation), PR #871 (COM-004 localized-template policy) and PR #872 (COM-005 tenant-scoped communication preferences).
- Latest verified COM-005 merge commit: `55192e5c89a84ab15dab2d9b1b4a49c15b96fd93`. Its exact-head CI, CodeQL, dependency review, API container build and repository governance checks all completed successfully.
- Canonical 91-module status: **49 In progress / 42 Planned / 0 fully implemented and verified**. No module is promoted to accepted solely because its PR merged or CI passed.
- Original repository `helloinnovators4/ulms` retains its independent architecture/phase/visual documentation. Its 91-module catalogue and live-acceptance register were synchronized to the primary repository's current status while preserving the original repository's unique content. The two repositories remain separate; this is not a claim that every file has been semantically reconciled or every primary source file has been backported.
- COM-005 is a partial implementation: authenticated tenant-scoped read/update, strict MongoDB storage, unique tenant/subject index, optimistic concurrency, transactional outbox metadata and authenticated preferences UI. Dispatch adapters do not yet enforce the preferences, and consent/version history, provider controls, full HTTP tenant-negative tests and browser/accessibility acceptance remain open.

### Current global standards source check

- 1EdTech's live standards portal identifies Edu-API as higher-education enterprise data exchange, LTI as secure tool integration, CASE as competency/standards exchange, QTI as assessment interchange, Caliper as learning analytics, and CLR/Open Badges as portable achievement records. Use Edu-API for higher-education SIS/LMS/campus exchange rather than treating OneRoster (the K–12 roster counterpart) as the primary university model.
- LTI 1.3 and LTI Advantage are the current final adoption path. Common Cartridge 1.4 is marked Candidate Final on the current 1EdTech page; QTI 3.0 is a final release. Keep specification status explicit in adapters and procurement/interop claims.
- W3C Verifiable Credentials Data Model 2.0 is a Recommendation (15 May 2025). 1EdTech Open Badges 3.0 and CLR 2.0 align with VC Data Model 2.0. Do not describe later drafts as Recommendations until W3C advances their status.
- OWASP ASVS 5.0.0 is the stable application-security verification baseline (published 30 May 2025). NIST SP 800-207 and SP 800-207A inform resource-centric zero-trust controls and cloud-native workload/service identity.
- WCAG 2.2 is a W3C Recommendation. Treat accessibility as testable module acceptance (keyboard, focus, target size, status announcements, contrast, zoom/reflow and assistive-technology paths), not a design aspiration.
- GDPR engineering must operationalize lawful basis/transparency, purpose limitation, minimization, accuracy, storage limitation, integrity/confidentiality and accountability. Applicability, controller/processor roles and retention schedules must be decided per institution and jurisdiction; do not make blanket compliance claims.
- MongoDB multi-document transactions require replica-set or sharded deployment, not a standalone server. Define transaction-level read/write concerns, test majority durability and failover/retry, use idempotent outbox consumers, and validate backup/restore and migration compatibility. Avoid per-operation write concern overrides inside a transaction.

### Next parallel delivery priorities

1. **COM-001/002/003/004/005 integrated communications:** resolve the two COM-002 competing audience-selector branches before choosing one canonical migration and API; connect audience evaluation, preference enforcement, template rendering, scheduling, inbox/provider delivery and idempotent receipts. No duplicate migration 0057 implementations.
2. **LIB-001/002 library:** port the tenant-scoped catalog foundation onto current mainline with a unique next migration version; add service/HTTP tenant-negative tests and a dedicated workspace; then add physical holdings/copies, licensed digital-resource entitlements and circulation lifecycle.
3. **OFF-003/004/005:** build durable sync, explicit per-domain conflict policies and device registration. Never use generic last-write-wins for grades, transcripts, financial ledgers or identity.
4. **LRN/REC academic lifecycle:** course content, assignment lifecycle, gradebook, moderation, publication and transcripts must share authoritative assessment/record invariants and immutable audit trails.
5. **FIN payment/ledger:** double-entry ledger, idempotent provider callbacks, reconciliation, refunds and immutable receipts before claiming payment processing complete.
6. **MAC/MAD/OPS/INT/DEV/ANA:** finish privileged platform controls, health/alerting, integrations, hosting/deployment, developer credential lifecycle, reporting and exports with tenant/role scoping and audit.
7. For every module: preserve requirements, update API/UI/docs in the same increment, test replica-set transactions, authorization, tenant isolation, migrations, negative paths, accessibility and end-to-end workflows; keep status In progress until all acceptance evidence exists.

### Primary sources checked

- 1EdTech standards portal: https://standards.1edtech.org/
- Edu-API: https://www.1edtech.org/standards/edu-api
- LTI 1.3 / LTI Advantage: https://www.1edtech.org/standards/lti
- Common Cartridge 1.4: https://www.1edtech.org/standards/cc
- QTI 3.0: https://www.imsglobal.org/spec/qti/v3p0/impl/
- Open Badges: https://www.1edtech.org/standards/open-badges
- W3C VC Data Model 2.0: https://www.w3.org/TR/vc-data-model/
- OWASP ASVS: https://asvs.owasp.org/
- NIST SP 800-207: https://csrc.nist.gov/pubs/sp/800/207/final
- NIST SP 800-207A: https://csrc.nist.gov/pubs/sp/800/207/A/final
- WCAG 2.2: https://www.w3.org/TR/wcag/
- European Commission GDPR principles: https://commission.europa.eu/law/law-topic/data-protection/information-business-and-organisations/principles-gdpr_en
- MongoDB transaction production considerations: https://www.mongodb.com/docs/manual/core/transactions-production-consideration/
- MongoDB replica-set write concern: https://www.mongodb.com/docs/manual/core/replica-set-write-concern/


## 27. LIB-001 parallel delivery slice — 21 December 2026

- A clean branch, `feat/lib-001-catalog-rebased-20261221`, was created from current mainline after the COM-005 merge and research refresh.
- The tenant-scoped catalog API slice from older draft PR #687 was ported without importing that branch's unrelated stale migrations. Migration numbering was rebased to **0054**, immediately after current mainline migration 0053 (communication preferences).
- The slice adds authenticated tenant-context catalog create/search endpoints; strict collection validation; unique tenant/accession and tenant search indexes; bounded material metadata validation; escaped regular-expression search; capped pagination; transactional record creation and outbox event; module wiring; migration and service tests; and a module-specific scope/acceptance document.
- The API currently handles catalog records for books, journals, theses, media and digital materials. It does **not** yet manage physical copies/holdings, locations/shelves, provider entitlements, circulation, fines, reservations or the complete metadata lifecycle.
- A dedicated authenticated responsive library catalog workspace is mounted on the `library` route, with search, material filtering and record creation. Browser E2E, tenant-switch/error-path and WCAG 2.2 verification remain open.
- Catalogue branch proposal: **50 In progress / 41 Planned / 0 verified complete**. This branch count is not mainline until the PR is reviewed and merged.
- Acceptance gates still required: exact-head CI; permission provisioning; replica-set HTTP tenant-negative tests; duplicate accession concurrency tests; browser E2E and WCAG 2.2; operational holdings/digital-resource workflows; integration with LIB-002 through LIB-005.
- The old PR #687 is not treated as merge-ready because it contains stale branch ancestry and migration registry changes for unrelated workstreams. Preserve its unique work and close/supersede it only after the clean branch is reviewed.
