# ULMS live global ecosystem research and implementation recheck — 2026-12-21

**Recheck time:** 2026-12-21 19:00 UTC+03:00  
**Primary repository:** [developulms/ulms](https://github.com/developulms/ulms)  
**Primary main commit audited:** `4809e589efa68316be696430c87dac7d797bf5f6`  
**Canonical catalogue blob:** `ba096f5b2aa5049258c6b6d0375abc61cdf00cd5`  
**Companion repository:** [helloinnovators4/ulms](https://github.com/helloinnovators4/ulms)  
**Companion main observed:** `3fdc58a734ac294bf5c4e0844abdb7eae3127d7a`

> This is a point-in-time evidence report. “In progress” is not equivalent to complete, accepted, production deployed or standards-certified. Repository source and exact-head CI evidence take precedence over older narrative snapshots.

## 1. Executive state — source-of-truth correction

The live canonical catalogue at `docs/modules/catalog.md` contains **91 unique modules across 16 workstreams: 49 In progress, 42 Planned, 0 verified complete**. All 91 rows remain not accepted/verified in the live acceptance register.

This is the current primary-main count. It supersedes stale totals in the earlier research document and its older workstream roll-up, which still describe a previous 45/46 snapshot and an intermediate 48/43 checkpoint. Do not copy those historic totals forward. The catalogue is authoritative; the frontend catalogue mirror and live-acceptance register must stay synchronized.

- Primary main: `4809e589efa68316be696430c87dac7d797bf5f6`.
- PR #869 (global research refresh and ACA-008/OFF-001 catalogue reconciliation) is merged.
- The latest main-head GitHub Actions observations for `4809e589...`: ULMS continuous integration **success**, CodeQL **success**, repository governance **success**.
- A live PR search returned **68 open pull requests, all 68 drafts and 0 ready-for-review** at the recheck. This count is a time-sensitive snapshot, not a durable repository property.
- Companion main observed: `3fdc58a734ac294bf5c4e0844abdb7eae3127d7a`. It independently advanced COM-005 documentation/status, so semantic reconciliation is required; do not assume companion status changes are in primary main.

## 2. Canonical 91-module register

| Workstream | Total | In progress | Planned |
|---|---:|---:|---:|
| Platform and tenant foundations | 6 | 6 | 0 |
| Identity and access management | 8 | 8 | 0 |
| Academic administration | 8 | 8 | 0 |
| Learning operations | 8 | 4 | 4 |
| Grades and academic records | 5 | 1 | 4 |
| Student, staff and faculty | 5 | 1 | 4 |
| Finance and payments | 7 | 2 | 5 |
| Library services | 5 | 0 | 5 |
| Communication and notices | 5 | 3 | 2 |
| Master Admin Console | 5 | 3 | 2 |
| Master Admin Dashboard | 5 | 3 | 2 |
| Integration and orchestration | 5 | 3 | 2 |
| Developer ecosystem | 4 | 1 | 3 |
| Offline and device capabilities | 5 | 2 | 3 |
| Operations and reliability | 6 | 3 | 3 |
| Reporting, search and data insights | 4 | 1 | 3 |
| **Total** | **91** | **49** | **42** |

### Platform and tenant foundations
- **In progress:** PLT-001, PLT-002, PLT-003, PLT-004, PLT-005, PLT-006
- **Planned:** None

### Identity and access management
- **In progress:** IAM-001, IAM-002, IAM-003, IAM-004, IAM-005, IAM-006, IAM-007, IAM-008
- **Planned:** None

### Academic administration
- **In progress:** ACA-001, ACA-002, ACA-003, ACA-004, ACA-005, ACA-006, ACA-007, ACA-008
- **Planned:** None

### Learning operations
- **In progress:** LRN-003, LRN-005, LRN-007, LRN-008
- **Planned:** LRN-001, LRN-002, LRN-004, LRN-006

### Grades and academic records
- **In progress:** REC-004
- **Planned:** REC-001, REC-002, REC-003, REC-005

### Student, staff and faculty
- **In progress:** PPL-001
- **Planned:** PPL-002, PPL-003, PPL-004, PPL-005

### Finance and payments
- **In progress:** FIN-005, FIN-007
- **Planned:** FIN-001, FIN-002, FIN-003, FIN-004, FIN-006

### Library services
- **In progress:** None
- **Planned:** LIB-001, LIB-002, LIB-003, LIB-004, LIB-005

### Communication and notices
- **In progress:** COM-003, COM-004, COM-005
- **Planned:** COM-001, COM-002

### Master Admin Console
- **In progress:** MAC-002, MAC-004, MAC-005
- **Planned:** MAC-001, MAC-003

### Master Admin Dashboard
- **In progress:** MAD-002, MAD-003, MAD-004
- **Planned:** MAD-001, MAD-005

### Integration and orchestration
- **In progress:** INT-001, INT-002, INT-003
- **Planned:** INT-004, INT-005

### Developer ecosystem
- **In progress:** DEV-001
- **Planned:** DEV-002, DEV-003, DEV-004

### Offline and device capabilities
- **In progress:** OFF-001, OFF-002
- **Planned:** OFF-003, OFF-004, OFF-005

### Operations and reliability
- **In progress:** OPS-002, OPS-003, OPS-004
- **Planned:** OPS-001, OPS-005, OPS-006

### Reporting, search and data insights
- **In progress:** ANA-002
- **Planned:** ANA-001, ANA-003, ANA-004

## 3. What is implemented — evidence-qualified

### Frontend / whole-project experience
- React, TypeScript, Vite and Tailwind workspace application with responsive role-oriented navigation, multi-tab workspace patterns and the 91-module catalogue/traceability surface.
- Dedicated workspace areas include academic administration, admissions/enrolment, Gradebook/results, learning, MAC, MAD and device/PWA.
- Accessibility and frontend contract tests exist. ACA-008 timetable workspace and OFF-001 installable PWA shell have merged delivery slices.
- A route, catalogue entry or scaffold is not a complete module. Several planned modules still lack end-to-end UI/API/persistence integration.

### Backend / academic
- NestJS/Fastify API foundations and bounded slices for calendar/term lifecycle, institutional hierarchy, curriculum/course catalogue, course offerings, admissions/enrolment, assessments/Gradebook, moderation, immutable result snapshots and released results.
- Attendance, discussions, activity policy and timetable work contain partial foundations.
- ACA-008 includes tenant-scoped timetable create/list/get/update/publish API, migration 0052, transactional writes/outbox, optimistic concurrency and weekly room/staff/cohort conflict detection. Remaining registry validation, term dependency integration, cancellation/history lifecycle, timezone exceptions, replica-set concurrency and cross-tenant HTTP tests, permission seeding, browser E2E and WCAG acceptance prevent whole-module acceptance.

### Identity / platform security
- OIDC Authorization Code + PKCE, issuer/discovery/JWKS and ID-token validation, verified tenant-session discovery/selection, session lookup, logout/revocation evidence, privileged MFA step-up policy, RBAC/ABAC foundations, trusted tenant context, metadata-only audit envelope and secret-reference policy.
- Still open: refresh rotation and full session lifecycle, production IdP provisioning, MFA enrollment/recovery, complete route/permission coverage, privileged-grant lifecycle/approval, shared audit writer and producer coverage, vault/KMS integration, and complete HTTP/browser/replica-set acceptance.

### MongoDB-native platform
- Native MongoDB driver foundation, tenant-scoped persistence boundaries, versioned migrations, replica-set transaction execution and transactional outbox foundations; CI uses a three-member replica-set test topology.
- Remaining: deployed topology/failover evidence, least-privilege runtime/migration roles, cross-domain tenant-negative HTTP tests, backup/restore drills and measured RPO/RTO. MongoDB supports multi-document ACID transactions, but ULMS must demonstrate correct use, bounded transaction duration and failure/retry behavior in its own workloads.

### Finance, communication, integrations, analytics
- Finance: scholarship/waiver and read-only reconciliation policy slices; fee, ledger, payment, receipt, refund and posting lifecycles remain incomplete.
- Communications: inbox/read-state and outbox persistence, localized template policy/rendering and user preference work; announcement lifecycle, audience targeting and provider delivery remain incomplete.
- Integrations: durable event/outbox, webhook verification foundations and worker/orchestration components; production provider adapters, durable idempotency, credential quotas, delivery and SDK lifecycle remain open.
- Analytics: governed metric definitions and bounded export policy; institutional report execution, lineage, secure delivery and full MAD reporting remain open.

### MAC / MAD
- MAC: platform configuration, integration/provider governance, privileged-grant inventory, environment configuration and demo-data controls have foundations. MAC-005 includes synthetic TEST/SANDBOX-only fixture validation, two-person approval, separately executed lifecycle transitions, disabled-by-default creation, metadata-only inventory and transactional integrity-audited execution. Authenticated administration, durable config registry, approval lifecycle, Vercel sync/drift/rollback and production deployment verification remain open.
- MAD: tenant onboarding visibility, reliability SLI/SLO policy and resource-utilization evaluation foundations. Authenticated telemetry ingestion, durable trends, governed thresholds, financial metrics, alert lifecycle and operational dashboards remain open.
- Demo data must remain synthetic, isolated, reversible and disabled by default; no automatic production seeding.

### Offline / devices / operations
- PWA shell/installability, IndexedDB tenant/user partitioning, local cache controls, durable queue and deterministic conflict-policy work are present at differing maturity levels.
- Remaining: safe replay/idempotency, conflict recovery, device trust/registration, local bridge/SDK, upgrade/rollback recovery, monitoring, restore execution and disaster-recovery drills.
- Never apply generic last-write-wins to grades, transcripts, financial ledgers or identity data.

## 4. Global research findings and design implications

### Interoperability — 1EdTech
The 1EdTech portfolio identifies Edu-API for higher-education enterprise data; LTI 1.3/LTI Advantage for secure tool launches and learning-tool services; QTI for assessment exchange; Caliper for learning activity analytics; CASE for competency frameworks; Common Cartridge for content portability; and CLR/Open Badges for portable learner achievements. OneRoster is principally the K–12 roster/gradebook exchange counterpart, not a substitute for higher-education Edu-API.

**ULMS actions:** build versioned provider adapters around canonical internal contracts; prioritize Edu-API, LTI Advantage, QTI, Caliper and CLR/Open Badges; validate trust, scopes and signatures; add idempotency, provenance and conformance fixtures. Claim certification only after the relevant 1EdTech process.

### European higher education
Erasmus Without Paper is an institutional network for secure exchange of student mobility information; institutions keep their own mobility management systems and connect them to the network. The European Student Card Initiative is therefore a real interoperability opportunity, not just a student-facing card feature.

**ULMS actions:** plan mobility agreements, incoming/outgoing mobility, learning agreements, recognition and transcript exchange as governed domain/integration capabilities; preserve institutional ownership, consent/legal basis and audit records.

### Accessibility and inclusion
WCAG 2.2 is a W3C Recommendation; W3C notes that it is intended for desktop and mobile web content and encourages using the current WCAG version. WCAG 2.2 was also approved as ISO/IEC 40500:2025.

**ULMS actions:** use WCAG 2.2 AA as the engineering target, with automated checks plus keyboard-only, screen-reader, focus visibility, target size, zoom/reflow, contrast and mobile manual verification. Do not claim conformance until the full evaluated scope passes.

### EU privacy and AI governance
GDPR principles require purpose limitation, data minimisation, accuracy, storage limitation, integrity/confidentiality and accountability. The EU AI Act uses a risk-based framework; certain education-related AI uses can fall within high-risk categories depending on the exact intended purpose and conditions.

**ULMS actions:** maintain data inventory, purpose/legal basis, retention and deletion workflows, processor/subprocessor controls, residency, access logs and breach procedures. Classify each AI use case before implementation; add human oversight, traceability, contestability and bias evaluation where required. Do not represent software controls as legal compliance.

### Open platform benchmarks
Open edX documents stable API communication between platform components and independently deployed applications/micro-frontends. Canvas provides a broad LMS API ecosystem. These are patterns to benchmark, not reasons to replace ULMS's approved architecture.

**ULMS actions:** keep a stable shell/design system; make domain workspaces independently extensible; publish versioned API/event contracts; govern plugin permissions, sandboxing, quotas, compatibility, audit and tenant scope.

### MongoDB architecture
MongoDB's document model, single-document atomicity, replica-set/sharded-cluster multi-document transactions and high-availability capabilities align with the chosen MongoDB-native foundation. Transaction support does not remove the need for careful schema boundaries, idempotent retries, indexes, outbox patterns, operational failover and realistic load tests.

**ULMS actions:** retain native driver, tenant-scoped repositories, explicit migration discipline, index budgets, transaction boundaries, outbox/inbox and retry-safe consumers. Validate failover and rollback on a real replica-set topology.

## 5. Parallel execution programme

The catalogue is the scope authority. Workstreams should progress in parallel while shared dependencies are completed first.

1. **Learning vertical slice:** LRN-001 course workspace, LRN-002 versioned content, LRN-004 assignments/submissions and LRN-006 gradebook. Continue LRN-003/005/007/008 already in progress. Consolidate duplicate attendance and offline-conflict branches rather than cloning the same work.
2. **Grades and academic records:** REC-001 grade entry, REC-002 independent review, REC-003 publication and REC-005 transcripts; integrate with LRN-006, assessment moderation, immutable result snapshots and audit.
3. **People and institutional operations:** PPL-002 staff/faculty profiles, PPL-003 responsibilities, PPL-004 assignments/availability and PPL-005 documents; integrate authoritative people registry with timetable and class allocation.
4. **Library:** start LIB-001 catalogue/holdings, then LIB-002 digital resources, LIB-003 circulation, LIB-004 holds and LIB-005 fines. Consolidate overlapping library API/UI PRs into one coherent vertical slice.
5. **Finance:** start FIN-001 fees/pricing, FIN-002 balanced ledger, FIN-003 payment processing, FIN-004 receipts and FIN-006 refunds while continuing FIN-005 waivers and FIN-007 reconciliation. No fabricated payment success; use provider sandbox, idempotency and reconciliation.
6. **Communication:** finish COM-001 announcement lifecycle and COM-002 audience targeting; continue COM-003 delivery, COM-004 templates and COM-005 preferences. Merge only after tenant-safe persistence, authorization, audit/outbox and delivery acceptance.
7. **MAC/MAD:** continue MAC-001 tenant admin and MAC-003 security policy approval; complete MAC-002/004/005 integration/config/demo-data lifecycle. Start MAD-001 health and MAD-005 finance/alerts while finishing MAD-002/003/004.
8. **Integration/developer:** INT-004 payment orchestration, INT-005 hosting orchestration, DEV-002 scoped credentials/quotas, DEV-003 SDKs, DEV-004 extension lifecycle.
9. **Offline/device:** OFF-003 durable synchronization, OFF-004 conflict resolution, OFF-005 device SDK/registration while completing OFF-001/002.
10. **Operations/analytics:** OPS-001 durable tenant-aware jobs, OPS-005 deployment/environment configuration and Vercel sync, OPS-006 incident/DR; ANA-001 institutional reporting, ANA-003 secure scheduled exports and ANA-004 permission-aware cross-domain search.
11. **Shared foundations (cross-cutting):** tenant context through HTTP/workers/events/callbacks, production IdP and session lifecycle, MFA enrollment/recovery, route-level authorization inventory, audit writer, privileged approval, vault/KMS, replica-set negative/race/rollback tests, observability and backup/restore.

## 6. Repository reconciliation

Both repositories are accessible and have distinct active histories. Primary main observed at `4809e589...`; companion main observed at `3fdc58a...`. Companion recently advanced COM-005 status while primary's catalogue also records COM-005 In progress; this is a concrete example of why code/docs need semantic reconciliation, not wholesale copying.

Rules:
- Preserve unique code, tests, migrations, docs, workflows and evidence from both repositories.
- Compare by subsystem and canonical module ID; classify each asset as identical, primary-only, companion-only, divergent, superseded or unresolved.
- Reconcile `DOCS/` versus `docs/` intentionally and respect case-sensitive paths.
- Do not copy manifests/lockfiles across Node/pnpm versions without explicit toolchain reconciliation.
- Keep primary catalogue authoritative unless an evidence-backed governance decision changes it.
- Track each repository's commit, PR and CI evidence separately; one repo's green checks do not validate the other.

## 7. Immediate governance / quality fixes

- Reconcile stale current-count text and workstream tables in the older `docs/research/ULMS-global-ecosystem-research-and-implementation-audit-2026-12-21.md` against the canonical catalogue. Historical snapshots should be explicitly labelled, never presented as current.
- Reconcile the live-acceptance register, frontend module mirror, roadmap summaries and README against the 49/42 catalogue.
- Audit the 68-draft backlog for duplicate work, superseded branches and dependency ordering; consolidate rather than proliferate drafts.
- Ensure all module status changes are generated/validated from the canonical catalogue and guarded by tests.
- Require exact-head CI, CodeQL, dependency review, API/container checks, tenant-negative integration tests, browser acceptance and accessibility evidence before merge/acceptance.
- Enforce no fake data, no fake payment/notification success, no cross-tenant fallback and no production demo-data seeding.

## 8. Acceptance definition

A module becomes verified complete only after its approved requirements and lifecycle, dedicated frontend, authenticated API, tenant-scoped persistence, RBAC/ABAC, audit/outbox/event semantics, migration/indexes, negative security tests, unit/integration/API/browser tests, accessibility/responsive behavior, exact-head CI and operator documentation all pass. Production acceptance additionally requires deployment evidence, real provider/IdP integration, monitoring, backup/restore and operational recovery drills where applicable.

Report separately: planned, in progress, implemented-but-unverified, verified complete and production accepted. At this recheck: **91 total; 49 in progress; 42 planned; 0 verified complete**. “In progress” may be policy-only, test-only, UI/API slice or partial integration.

## 9. External research references

- 1EdTech standards portal: https://standards.1edtech.org/
- 1EdTech specifications and conformance: https://www.1edtech.org/specifications
- Edu-API: https://www.1edtech.org/standards/edu-api
- LTI: https://www.1edtech.org/standards/lti
- QTI: https://www.1edtech.org/standards/qti
- Open Badges: https://www.imsglobal.org/spec/ob/v3p0
- Erasmus Without Paper: https://erasmus-plus.ec.europa.eu/european-student-card-initiative/ewp
- GDPR: https://eur-lex.europa.eu/eli/reg/2016/679/oj/eng/
- EU AI Act: https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:32024R1689
- WCAG 2.2: https://www.w3.org/TR/WCAG22/
- ISO/IEC 40500:2025 accessibility standard announcement: https://www.w3.org/press-releases/2025/wcag22-iso-pas/
- Open edX architecture: https://docs.openedx.org/en/latest/developers/references/developer_guide/architecture.html
- MongoDB transactions: https://www.mongodb.com/docs/manual/core/transactions/
- MongoDB multi-tenant architecture: https://www.mongodb.com/docs/manual/core/moveable-collections/multi-tenant/
- Canvas LMS API: https://www.instructure.com/doc/api/

## 10. Scope and limitations

This recheck is based on repository metadata, canonical catalogue, acceptance register, selected implementation notes, current workflow-run observations and public standards/platform documentation. It is not a complete code review of every file or a live deployment/production acceptance test. Every further status change requires fresh evidence and exact-head verification.


## Live follow-up checkpoint — 2026-12-21 19:10 UTC+03:00

This follow-up supersedes only the time-sensitive PR/workflow observations above; the primary-main module counts remain as stated unless the catalogue is merged.

- Primary main remains `4809e589efa68316be696430c87dac7d797bf5f6`; the canonical main catalogue remains **91 modules / 49 In progress / 42 Planned / 0 verified complete**.
- PR #871 (COM-004 localized templates) and PR #872 (COM-005 communication preferences) were subsequently merged into primary main. Their exact-head CI, CodeQL, dependency review, API image and governance checks were successful.
- PR #874 (this research refresh) is open, draft, mergeable; latest observed checks: ULMS CI, CodeQL, dependency review and governance all successful. It has not been merged.
- PR #875 (LIB-001 tenant-scoped catalog API) is open, draft, mergeable; 22 files, 597 additions, 24 deletions at its latest observed head. Exact-head ULMS CI, CodeQL, dependency review, API image and governance all successful. It has not been merged. Its module status change is therefore pending, not yet part of main.
- PR #876 (PPL-002 staff/faculty profile policy foundation) is open, draft, mergeable; 6 files, 256 additions and 8 deletions before the latest TypeScript fix commit. Its first exact-head CI and API image builds exposed a TypeScript narrowing defect in draft-status validation. The defect was corrected in commit `3947975b69951ac5fba4c89e98638c1f05c99fcb`; fresh CI, API image and CodeQL runs were queued/in progress at this checkpoint, so the fix is not yet verified by green CI.
- Latest open-PR search returned **70 open pull requests, all 70 drafts and zero ready-for-review**. This high draft count makes consolidation, stale-branch triage and clear merge gates a priority. Do not equate open drafts with delivered functionality.
- PPL-002 has a policy-only foundation and is classified In progress on PR #876's branch; its API, tenant persistence, audit/outbox, dedicated workspace and end-to-end acceptance remain open. Main remains 49/42 until relevant PRs merge.

Do not promote PRs to ready or merge drafts automatically. Recheck exact head SHAs and required workflows immediately before any merge.
