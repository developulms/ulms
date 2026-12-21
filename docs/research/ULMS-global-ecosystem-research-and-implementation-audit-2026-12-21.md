# ULMS global ecosystem research and implementation audit — 2026-12-21

**Audit date:** 2026-12-21  
**Primary repository:** `developulms/ulms`  
**Audited main commit:** `235d9811f375fd85e60b6dacd374929108b81fa2`  
**Companion repository:** `helloinnovators4/ulms`  
**Companion main commit:** `062db9639ff24e9e791ccd57ac3b732f9c9f2ce7`  
**Canonical module register:** `docs/modules/catalog.md` on the primary repository.

> This is a point-in-time repository and research audit, not a declaration of production readiness, standards certification, legal compliance, or complete module delivery.

## Current repository refresh — 2026-12-21, post-MAC-005

- Primary `main`: `235d9811f375fd85e60b6dacd374929108b81fa2`; 933 tracked files, 270 frontend source files, 230 API source files, 153 API tests and 239 `docs/` files.
- Companion `main`: `062db9639ff24e9e791ccd57ac3b732f9c9f2ce7`; 494 tracked files, 98 frontend source files, 168 API source files, 77 API test/spec files and 204 combined `DOCS/` + `docs/` files.
- Path-level comparison: 92 shared, 841 primary-only and 402 companion-only paths. This is not semantic parity.
- Open pull requests: 67 primary (all drafts) and 6 companion (all drafts). Draft work is not merged work.
- PR #854 (MAD-004) and PR #856 (MAC-005) are merged. PR #857 (MAD-005), #858 (LRN-002), and offline PRs #708/#709 remain draft work at this observation.
- The duplicate OFF-003 branch PR #859 was closed as redundant after comparison with #708/#709; no competing queue implementation was merged.

## 1. Executive findings

- The canonical programme contains **91 atomic modules across 16 workstreams**.
- The current primary-repository catalogue classifies **44 In progress, 47 Planned, 0 fully implemented and accepted, and 0 verified complete**.
- “In progress” means a partial implementation, policy, UI/API slice, test or other delivery has begun. It does not mean end-to-end operational.
- The primary repository main tree contains **933 files**: 270 under `apps/web/src/`, 230 under `services/api/src/`, 153 under `services/api/test/`, 239 under `docs/`, and 58 migration-path files matching the audit's migration scan.
- The companion repository main tree contains **494 files**: 98 under `apps/web/src/`, 168 under `services/api/src/`, 77 under `services/api/test/`, 204 under `DOCS/` and `docs/`, and 57 migration-path files matching the same scan.
- Current path-level comparison: 92 shared file paths, 841 primary-only paths, and 402 companion-only paths. This is path evidence only, not semantic equivalence; it is not a license to overwrite either repository.
- At observation, the primary repository had 67 open pull requests, all drafts; the companion repository had 6 open pull requests, all drafts. Draft work is not merged work.
- The latest primary main commit is `235d981` (MAC-005 demo-data lifecycle reconciliation), following merged PR #854 (MAD-004 resource-utilization policy foundation; merge commit `6167b12`) and PR #856 (MAC-005; merge commit `235d981`). The companion main commit is `062db963`.
- Current CI evidence is commit-specific. Green CI does not prove all modules, live IdP, production integrations, deployment, backup/restore or user journeys are accepted.

## 2. Canonical 91-module status

### 2.1 Workstream roll-up

| Workstream | Total | In progress | Planned |
|---|---:|---:|---:|
| Platform and tenant foundations | 6 | 6 | 0 |
| Identity and access management | 8 | 8 | 0 |
| Academic administration | 8 | 7 | 1 |
| Learning operations | 8 | 3 | 5 |
| Grades and academic records | 5 | 1 | 4 |
| Student, staff and faculty | 5 | 1 | 4 |
| Finance and payments | 7 | 2 | 5 |
| Library services | 5 | 0 | 5 |
| Communication and notices | 5 | 1 | 4 |
| Master Admin Console | 5 | 3 | 2 |
| Master Admin Dashboard | 5 | 3 | 2 |
| Integration and orchestration | 5 | 3 | 2 |
| Developer ecosystem | 4 | 1 | 3 |
| Offline and device capabilities | 5 | 1 | 4 |
| Operations and reliability | 6 | 3 | 3 |
| Reporting, search and data insights | 4 | 1 | 3 |
| **Total** | **91** | **44** | **47** |

### 2.2 In-progress module IDs

- Platform: PLT-001, PLT-002, PLT-003, PLT-004, PLT-005, PLT-006.
- Identity/security: IAM-001, IAM-002, IAM-003, IAM-004, IAM-005, IAM-006, IAM-007, IAM-008.
- Academic administration: ACA-001, ACA-002, ACA-003, ACA-004, ACA-005, ACA-006, ACA-007.
- Learning: LRN-005, LRN-007, LRN-008.
- Grades/records: REC-004.
- People: PPL-001.
- Finance: FIN-005, FIN-007.
- Communications: COM-003.
- MAC: MAC-002, MAC-004, MAC-005.
- MAD: MAD-002, MAD-003, MAD-004.
- Integrations: INT-001, INT-002, INT-003.
- Developer ecosystem: DEV-001.
- Offline/device: OFF-002.
- Operations: OPS-002, OPS-003, OPS-004.
- Analytics: ANA-002.

### 2.3 Planned module IDs

- Academic administration: ACA-008.
- Learning: LRN-001, LRN-002, LRN-003, LRN-004, LRN-006.
- Grades/records: REC-001, REC-002, REC-003, REC-005.
- People: PPL-002, PPL-003, PPL-004, PPL-005.
- Finance: FIN-001, FIN-002, FIN-003, FIN-004, FIN-006.
- Library: LIB-001, LIB-002, LIB-003, LIB-004, LIB-005.
- Communications: COM-001, COM-002, COM-004, COM-005.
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

The primary repository includes NestJS/Fastify API foundations and bounded slices for academic calendar/term lifecycle, organization hierarchy, curriculum/course catalogue, course offerings, admissions/enrolment, assessments/Gradebook, moderation, immutable result snapshots and released student results. Attendance and discussions have policy foundations and ongoing work. Timetable work is an active delivery branch, not yet a completed module.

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

PWA shell and device workspace foundations exist. IndexedDB partitioning is present on main. Durable synchronization and deterministic conflict-policy work are in open draft PRs #708 and #709, not yet merged to main. Full authenticated offline data lifecycle, safe replay/idempotency, device registration/trust, local bridge/SDK, sync recovery and operational telemetry remain open. Generic last-write-wins must not be used for grades, transcripts, financial ledgers or identity data.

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

1. **Catalogue drift:** Historical README/research snapshots still contain earlier 42/49 and 39/52 totals; the current canonical catalogue reports 44/47. Synchronize current summaries to the catalogue and retain older counts only as dated history.
2. **PR accumulation:** the primary repository has many open drafts; prioritize consolidation, superseded-branch closure and exact-head CI rather than opening duplicate slices.
3. **Two-repository divergence:** only 92 paths are shared in the current path comparison. Semantic and security parity require subsystem-level review.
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
