# Partial-module execution backlog — 2026-12-22

**Current status:** No modules are labelled Planned on primary mainline after PR #993 and PR #997 moved ANA-004 and ANA-003 into In progress with partial policy foundations. This file is retained as a forward execution backlog for unfinished modules and acceptance work, not as a claim that the programme is complete.

**Mainline code baseline:** 91 modules / 16 workstreams / 91 In progress / 0 Planned / 0 fully accepted / 0 verified complete after PR #997 at `3c0d3e202bc1119cc73ded118ba6941b08d1d758`. Documentation status reconciliation merged in PR #1003 at `aee5a5a5b605ad035c87afb52b67b2b3e3006d5e`.

## Newly activated partial analytics modules

| Module | Dependencies | Merged foundation | Remaining delivery focus |
|---|---|---|---|
| ANA-003 — Secure export and scheduled report delivery | ANA-001, COM-003 | PR #997 merged trusted report/tenant/permission binding, bounded format/purpose/recipient/retention/schedule/idempotency policy, independent approval for confidential/aggregate exports and execution-time reauthorization. | Durable export jobs, MongoDB migrations/indexes, transactional outbox, worker execution, record-level report adapter, managed encryption/KMS, private artifact storage/digest, download grants, COM-003 delivery, retention/deletion/legal hold, API, React workspace and replica-set/browser/security acceptance. |
| ANA-004 — Cross-domain search and discovery | IAM-004, PLT-001 | PR #993 merged bounded tenant/IAM-bound query plans, safe index projections, classification/resource restrictions, source-version ordering and candidate reauthorization requirements. | Search backend/index mapping, durable ingestion/outbox consumer, tombstones/rebuilds, IAM-004 query and hydration adapter, permission pre-filtering, ranking/facets/autocomplete, API, React workspace, telemetry, freshness SLO and replica-set/browser/security acceptance. |

## Parallel delivery lanes

1. **Learning and records:** finish active assignments, Gradebook and result-publication increments; continue student course-space content, authoring, resources, activities and instructor workflows after the merged PR #967 foundation. Keep assignment, Gradebook, moderation, result release, transcript and credential issuance as distinct audited workflows.
2. **Finance:** fee schedule, student ledger, payments, settlement, receipts and refunds form a governed chain. Use integer minor units with explicit ISO currency, immutable ledger entries, idempotent provider events and independent approval for adjustments/refunds.
3. **People and library:** staff/student identity and ownership foundations precede profile/document workflows; digital licensing remains separate from physical circulation and holdings.
4. **Communications:** announcement publishing integrates with audience, template and delivery policy; communication preferences and consent gate each channel.
5. **Platform governance:** MAC and MAD depend on IAM and OPS foundations. Separate control-plane commands from dashboard read models; require independent approval and metadata-only audit.
6. **Developer and offline:** API contracts precede developer gateway and SDK delivery; offline conflict handling and device trust precede safe replay for sensitive workflows.
7. **Analytics:** governed metric definitions precede query execution, dashboards, exports and search; require row-level authorization, cohort suppression, query budgets, lineage, controlled downloads and revocation/deletion freshness.

## Cross-lane sequencing constraints

- Define and version API contracts before implementing UI/API consumers; screens must not invent domain data contracts.
- Reuse trusted tenant context, permission checks, MongoDB repositories, migration runner, transactional audit/outbox and idempotency primitives.
- Keep high-risk state changes server-authoritative and auditable. Client state is never settlement, approval, grade-release or identity proof.
- Use replica-set integration tests for transaction, rollback, concurrency, duplicate/replay and cross-tenant cases. Add browser E2E and WCAG 2.2 tests for real operator/learner workflows.
- Do not use last-write-wins for grades, transcripts, financial ledgers, identity or institutional approvals.
- Do not mark modules accepted based on route presence, policy helpers, mocked fixtures, unit tests alone or green CI outside the exact relevant commit.

## Immediate execution order

1. Continue full vertical implementation and acceptance of ANA-003 and ANA-004 in parallel with the other active modules; their merged policy foundations do not complete the services.
2. Continue DEV-002 secret lifecycle, durable registry, IAM-005 grant/approval, atomic quotas, gateway enforcement and developer portal.
3. Continue MAD-001 telemetry ingestion, fleet/worker/provider health, historical SLI/SLO, durable alert lifecycle, capacity and incident workflows.
4. Continue LRN-001, MAC-003, LIB-005, finance, records, people and offline partial workflows without duplicating already-merged increments.
5. Each increment should include API, UI, persistence/migration, tests and acceptance documentation where warranted. Update canonical rows and frontend/catalogue mirrors only when actual implementation evidence exists; run exact-head checks in both repositories independently.


## Parallel execution checkpoint — 2026-12-27 UTC

**Status reconciliation:** the canonical scope remains 91 atomic modules across 16 product workstreams. The planning baseline remains 91 In progress / 0 Planned / 0 fully accepted / 0 verified complete. The new PRs below are bounded increments and do not justify promoting any whole module to accepted or complete. The repository-foundation workstream remains separate from the 91 product modules.

### New parallel implementation increments

| Module | Draft PR | Delivered increment | Exact-head status |
|---|---:|---|---|
| ANA-004 — Cross-domain search and discovery | [#1175](https://github.com/developulms/ulms/pull/1175) | Reject proxy-backed query/context/projection records and arrays; snapshot validated data; regression tests. | All five repository checks passed. Search backend, ingestion/outbox, IAM adapter, API/UI and freshness acceptance remain open. |
| MAD-001 — Platform and service health overview | [#1176](https://github.com/developulms/ulms/pull/1176) | Reject proxy-backed health snapshots/component records/arrays; immutable safe snapshots; regression tests. | All five repository checks passed. Telemetry, fleet/provider/worker health, SLI/SLO history, alerts and incident workflows remain open. |
| DEV-002 — API credentials, scopes and quotas | [#1177](https://github.com/developulms/ulms/pull/1177) | Reject proxy-backed credential, nested scope/quota and scope-array inputs; safe snapshots; regression tests. | All five repository checks passed. Secret issuance/delivery, durable registry, IAM-005 approvals, distributed quotas, gateway enforcement and portal remain open. |
| LIB-005 — Library fines and charges | [#1178](https://github.com/developulms/ulms/pull/1178) | Reject proxy-backed charge evidence and validate dense terminal-event arrays and every event before use. | Re-run of exact-head checks is in progress after a test-fixture correction; do not treat as green yet. Durable assessment, FIN-002 posting, waivers/disputes, API/worker/UI remain open. |
| ANA-003 — Secure export and scheduled report delivery | [#1179](https://github.com/developulms/ulms/pull/1179) | Validate immutable tenant/job-bound private encrypted artifact metadata, digest syntax, row/byte limits, key reference and retention expiry. | All five repository checks passed. Durable jobs, encryption/storage, byte-level digest verification, downloads, delivery, retention/deletion and API/UI remain open. |
| OFF-003 / OFF-004 — Offline sync and conflict resolution | [#1180](https://github.com/developulms/ulms/pull/1180) | Reject proxy-backed mutation, policy, response, conflict and changed-field inputs; snapshot records and validate dense arrays. | Exact-head checks are running. Device encryption, IndexedDB queue, Service Worker, durable inbox/outbox, user conflict resolution and browser/replica-set acceptance remain open. |

All six are draft, unmerged pull requests. No production deployment, live publication, external credential creation, paid service activation or sensitive offline caching was performed.

### Existing parallel work retained without duplication

- WordPress standalone university plugin and ULMS Integration Gateway remain in their separate WP workstream (including draft PR #1167); do not mix marketing or backend MAC changes into that branch.
- MAC deployment operation lifecycle/worker-fencing work remains in its existing PR #1066 and requires migration-number/registry reconciliation against current mainline before it can be safely integrated.
- COM-002 communications recipient-resolution work remains in PR #1171.
- ULMS Marketing, Advertising & Growth remains separate in PR #1174.
- Existing learning, finance, people, records, library, offline and platform increments remain partial unless their exact acceptance evidence is recorded in the canonical module register.

### Next parallel delivery priorities

1. Reconcile and complete the persistent MAC worker/privileged queue boundary with unique migration numbering, atomic lease fencing, durable operation history, transactional audit/outbox, restart recovery and security/replica-set tests.
2. Build ANA-003 durable export jobs and ANA-004 search index/outbox ingestion as separate tenant-safe services, then add IAM reauthorization, API/UI and operational acceptance.
3. Complete DEV-002 server-side secret lifecycle and atomic distributed quotas; complete MAD-001 telemetry ingestion and durable alert/incident lifecycle.
4. Continue LRN-001 instructor/content/activity workflows, LIB-005 financial posting/waivers, and the remaining finance, records, people, communications and offline vertical slices in parallel according to their dependency contracts.
5. Update canonical module rows only when code, persistence, authorization, API/UI, tests and operational acceptance evidence exists. Passing a policy-only PR is not module acceptance.


### MAC current-mainline integration — PR #1182

A new current-mainline MAC proposal was opened as [PR #1182](https://github.com/developulms/ulms/pull/1182). It replaces the stale-base proposal in #1066 for integration review:
- preserves the already registered learning attendance migrations 0059 and 0060, and allocates MAC indexes as 0061;
- registers the MAC module on current mainline;
- derives tenant and actor from the authenticated tenant context rather than trusting request-supplied identity;
- validates and snapshots bounded deployment payloads;
- writes operation creation, lifecycle and worker-lease events transactionally through the existing outbox;
- adds service-boundary adversarial tests and replica-set integration coverage.

PR #1182 remains draft. Its persistent worker polling loop, privileged system-worker queue boundary, approval workflow, provider registry/adapters, credential broker, deployment execution, rollback and full E2E acceptance remain outstanding. The older #1066 branch still has the 0059 collision and stale base; it is not a safe integration candidate.


### Learning attendance request-boundary hardening — PR #1183

[PR #1183](https://github.com/developulms/ulms/pull/1183) extends the LRN attendance vertical slice by rejecting proxy-backed service inputs before reflective traps can run, snapshotting allowlisted own data properties and adding adversarial regression tests. It is draft and unmerged; it does not complete attendance lifecycle, grading/learning workflows or browser/replica-set acceptance.


### People/staff assignment input hardening — PR #1184

[PR #1184](https://github.com/developulms/ulms/pull/1184) rejects proxy-backed staff assignment records and evidence arrays before reflection traps can execute, with adversarial regression coverage. It is draft and unmerged. PPL-004 still requires trusted service integration, durable effective-dated persistence, overlap serialization, approval, calendar/DST handling and full acceptance.


### People/responsibility assignment input hardening — PR #1185

[PR #1185](https://github.com/developulms/ulms/pull/1185) adds proxy-safe input handling for PPL-003 date-only responsibility records and conflict arrays. It is draft and unmerged; durable assignment persistence, tenant authorization, overlap serialization, approval and audit/outbox acceptance remain open.


### Learning content policy hardening — PR #1186

[PR #1186](https://github.com/developulms/ulms/pull/1186) rejects proxy-backed learning content records and permission arrays, validates own data properties and snapshots bounded permissions before publish/archive policy decisions. It is draft and unmerged. LRN-001 still needs durable file storage, malware scanning, content version persistence, course-membership authorization, delivery controls and full acceptance.
