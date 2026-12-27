# ULMS module register

This is the source of truth for atomic module execution status. Workstreams are not modules; do not report their count as the total module count.

## Required module record
Stable ID; name; domain; owner; purpose/workflows; dependencies; data ownership and tenant scope; authorization; API/events; UI surfaces; acceptance criteria; required tests; documentation/operations; status; evidence; risks; review revision.

## Atomic module baseline

The initial atomic inventory is maintained in [catalog.md](catalog.md): 91 modules across 16 product-domain groupings. The repository-foundation workstream is tracked separately and is not counted as a product module. Primary mainline is now 91 In progress / 0 Planned after PR #993 merged ANA-004's search policy foundation and PR #997 merged ANA-003's secure-export policy foundation. ANA-004 remains partial: search backend/indexing, outbox worker, IAM-004 adapter, API/UI and operational acceptance are open. PR #997 merged ANA-003's secure-export request/approval/reauthorization policy; the module remains partial and unaccepted. PR #967 LRN-001, PR #968 MAC-003, PR #970 LIB-005, PR #976 MAD-001 and PR #982 DEV-002 are partial increments, not full-module acceptance. PR #989 adds MAD-001 policy validation; PR #986 hardens DEV-002 registered-scope and input validation; neither makes a whole module complete. ANA-004 and ANA-003 are merged partial policy increments; search backend/indexing and export jobs/artifacts/delivery/API/UI/operational acceptance remain open. 0 fully implemented, 0 verified and 91 remaining (including in-progress work). These counts are parsed from the canonical row-level catalogue; the repository-foundation workstream is tracked separately and is not one of the 16 product workstreams. These are planning-scope counts and must change only with documented catalog revisions and evidence.

## Recent parallel policy foundations and vertical slices (2026-12-21–22)

- **PPL-001 — Student profile management:** PR #1012 merged the tenant-scoped profile API, migration 0055, optimistic/idempotent writes with transactional outbox events, active-tenant student self-service workspace, and service/migration/HTTP/frontend contract tests. Exact-head ULMS CI, CodeQL, Dependency Review, API container build and repository governance all passed. Do not infer a production deployment or full module acceptance from these checks. Browser E2E, permission catalogue/grant provisioning and privacy/records-lifecycle acceptance remain outstanding; the module is still partial. See [PPL-001 specification](../people/ppl-001-student-profile-api.md).

- **PR #1001 — OPS-003 / MAD-001:** hardens alert-rule and metric-sample input validation against symbol keys, non-enumerable fields and accessor-backed getters; tests prove getters are not invoked. It does not add telemetry collection, durable alert state, notifications or incident management.

- [MAD-001 — Platform and service health overview](MAD-001-platform-health-overview.md): PR #976 adds strict no-store liveness/readiness checks for the serving API instance; PR #989 adds immutable aggregate snapshot validation, freshness and status/count reconciliation. Telemetry ingestion, fleet/worker/provider health, SLI/SLO history and incident workflows remain open.
- [DEV-002 — API credentials, scopes and quotas](DEV-002-api-credentials-scopes-and-quotas.md): PR #982 merged tenant/platform credential metadata and request policy; PR #986 added current registered-scope checks, strict input-shape validation and revocation chronology. Secret issuance/delivery, durable registry, IAM-005 approvals, atomic quotas, gateway enforcement, audit/outbox and developer portal remain open.
- [Global ecosystem standards crosswalk](../research/ULMS-global-ecosystem-standards-crosswalk-2026-12-22.md): external standards and architecture implications across all 16 workstreams.

- [LIB-005 — Library fines and charges](LIB-005-library-fines-and-charges.md): deterministic tenant-bound overdue/lost/damage assessment policy; durable assessment, FIN-002 posting, API, worker, workspace and replica-set/browser acceptance remain open.

- [MAC-003 — Security policy administration](MAC-003-security-policy-administration.md): privileged version-bound policy-change authorization with independent approvals and phishing-resistant MFA; durable registry, enforcement propagation, transactional audit/outbox and MAC workspace remain open.
- [LRN-001 — Course learning workspace](LRN-001-course-learning-workspace.md): existing fail-closed course capability policy plus an authenticated student course-space API and responsive course-card/assignment-filtering slice merged in PR #967; instructor workspace, course content, replica-set and browser acceptance remain open.

- [LRN-002 — Learning content management](LRN-002-learning-content-management.md): immutable versioned metadata and permissioned draft/publish/archive policy; durable API, object storage and audience enforcement remain open.
- [OFF-004 — Synchronization conflict resolution](OFF-004-synchronization-conflict-resolution.md): deterministic version-aware decisions; durable replay, user resolution and transactional audit remain open.
- [MAD-005 — Financial metrics and operational alerts](MAD-005-financial-metrics-operational-alerts.md): source-attributed aggregate metric evaluation; live ingestion, durable history, dashboards and alert delivery remain open.
- [FIN-003 — Payment processing](FIN-003-payment-processing.md): trusted provider-event verification evidence and monotonic payment state transitions; provider adapters, durable idempotency, ledger/audit/outbox transaction, reconciliation and payment UX remain open.
- [FIN-002 — Student billing and account ledger](FIN-002-student-billing-and-account-ledger.md): append-only integer-minor-unit student ledger plus balanced single-currency double-entry journal policy; durable tenant-scoped posting, unique idempotency, audit/outbox and authenticated workflows remain open.
- [REC-005 — Academic transcript management](REC-005-academic-transcript-management.md): tenant-bound deterministic immutable snapshots and canonical SHA-256 integrity checks; authorized issuance, persistence, signing, official rendering and student/registrar workflows remain open.
- [OFF-003 — Durable offline synchronization engine](OFF-003-durable-offline-synchronization-engine.md): tenant/device-bound mutation envelopes and explicit conflict outcomes; IndexedDB queue, encryption, Service Worker sync, durable server inbox/outbox and device acceptance remain open.
- [PPL-005 — People documents and credentials](PPL-005-people-documents-and-credentials.md): tenant-bound metadata, quarantine, independent release and terminal revocation policy; encrypted storage, scanning, retention enforcement, issuer verification and user workflows remain open.
- [PPL-004 — Staff assignments and availability](PPL-004-staff-assignments-and-availability.md): UTC booking policy plus trusted-tenant effective-dated assignments and IANA-timezone recurring availability; persistence, authorization and concurrency-safe scheduling remain open.

## Canonical product workstreams

Current status is derived from the canonical 91-row catalogue; counts below are the authoritative planning labels for this snapshot. Every workstream has active implementation activity, but none is thereby accepted as complete.

| Workstream | Total | In progress | Planned |
|---|---:|---:|---:|
| Platform and tenant foundations | 6 | 6 | 0 |
| Identity and access management | 8 | 8 | 0 |
| Academic administration | 8 | 8 | 0 |
| Learning operations | 8 | 8 | 0 |
| Grades and academic records | 5 | 5 | 0 |
| Student, staff and faculty | 5 | 5 | 0 |
| Finance and payments | 7 | 7 | 0 |
| Library services | 5 | 5 | 0 |
| Communication and notices | 5 | 5 | 0 |
| Master Admin Console | 5 | 5 | 0 |
| Master Admin Dashboard | 5 | 5 | 0 |
| Integration and orchestration | 5 | 5 | 0 |
| Developer ecosystem | 4 | 4 | 0 |
| Offline and device capabilities | 5 | 5 | 0 |
| Operations and reliability | 6 | 6 | 0 |
| Reporting, search and data insights | 4 | 4 | 0 |

## Foundation components (not product-module completion)

| Component | Status | Evidence |
|---|---|---|
| Repository governance baseline | In progress | Root policy and docs committed |
| React/Vite/Tailwind/PWA shell | In progress | Responsive grouped workspace navigation, multi-card overview, activity/workspace tabs, API-backed calendar/organization screens and explicit backend-dependent states in `apps/web`; Vite PWA build foundation reused |
| NestJS/Fastify API shell | In progress | `services/api` scaffold |
| OpenAPI bootstrap and liveness route | In progress | API bootstrap and health controller |
| Academic organization hierarchy API | In progress | Tenant-scoped campus/faculty/school/department hierarchy with validated create, inline name update, permission-guarded leaf-only soft archival, parent-first restoration and transactional subtree reparenting; optimistic concurrency, active-child/active-parent safeguards, cycle/depth validation, descendant ancestry recalculation, parent-version serialization, transactional outbox events and live replica-set tenant-isolation tests committed. Archived-record browsing and parent-first restore UI are implemented; reparenting UI exposes constrained Move controls for active faculties, schools and departments. PRs #94–#103 deliver the API/UI lifecycle increments; full lifecycle acceptance, production operational evidence, historical effective dates and institutional policy rules remain outstanding |
| Academic calendar and term API | In progress | Tenant-scoped create/list/read/publish service, bounded validation, migration 0003 and transactional outbox events committed; PR #79 adds frontend list/create/publish integration, PR #84 adds controlled draft term editing, PR #110 adds strict optimistic concurrency to prevent stale term replacements, and PR #115 adds draft metadata editing with term-boundary revalidation and the matching frontend editor. PR #124 adds permission-guarded published-calendar archive (blocked while any term is active) and reopen of previously published calendars. PR #127 adds permission-guarded scheduled-term activation (one active term at a time) and active-term completion. PR #130 adds immutable tenant-scoped snapshots for every calendar lifecycle transition, migration 0009, bounded paginated history API, responsive frontend history viewer, and replica-set tests for tenant isolation, cursor boundaries, lifecycle coverage and transaction rollback. PR #130 merged as `4940ab2b559e43d75727b7f3d2a91e8a6d9cca53` after all four exact-head workflows passed. Institutional date rules, term cancellation/rollback, restore-from-history, timetable/enrolment integration and full acceptance remain outstanding |
| MongoDB connection lifecycle | In progress | Managed connection and readiness probe scaffold committed |
| Tenant-scoped MongoDB repository boundary | In progress | Scoped CRUD/aggregation helper, immutable tenant ownership and session propagation committed |
| Versioned migrations and index governance | In progress | Locked checksum-verified migration runner and initial tenant registry migration committed |
| Replica-set transaction boundary | In progress | Topology verification and session wrapper committed; live replica-set integration tests pending |
| Credential resolver and authentication guard | In progress | Bearer credential boundary committed; default resolver rejects until a real provider is configured |
| RBAC/ABAC enforcement primitives | In progress | Route permission/role guard and service-level tenant-aware policy evaluator committed; integration pending |
| MFA enrollment and challenge | Planned | Requirements only; trusted MFA assertion contract defined |
| Tenant context enforcement primitives | In progress | Global guards, async context propagation, tenant-scoped repository and negative unit tests committed; full integration verification pending |
| Transactional outbox and durable events | In progress | Transaction-bound writer, atomic lease repository, retry/dead-letter dispatcher and collection migration committed; transport and worker scheduling pending |
| Offline durable synchronization | Planned | PWA configuration only |

Atomic module decomposition baseline v0.1.0 is now recorded in [catalog.md](catalog.md). Current catalog counts (2026-12-21): 91 total; 55 in progress; 0 fully implemented; 0 verified; 36 planned; 91 remaining including in-progress. Expand the catalog through documented scope revisions as additional requirements are confirmed.


## Academic calendar revision-history delivery (2026-12-10)

- PR #130 merged as `4940ab2b559e43d75727b7f3d2a91e8a6d9cca53`; exact-head CI/typecheck/build/tests, CodeQL, Dependency Review and repository governance passed.
- The API now captures immutable tenant-scoped revisions transactionally for create, metadata update, term update, publish, activate, complete, archive and reopen. Migration 0009 establishes strict validation and indexes; the history endpoint is bounded and tenant-authorized.
- The responsive frontend exposes revision history with pagination and clears its state on sign-out and institution changes. Replica-set integration tests cover cross-tenant access denial, lifecycle snapshots, pagination boundaries and outbox rollback.
- The atomic module remains **in progress**. This feature delivery does not satisfy institutional date rules, term cancellation/rollback, restore-from-history, timetable/enrolment integration or the full ACA-001 acceptance criteria.
- Historical note: older 7/84 and 11/80 figures are point-in-time snapshots and are superseded by the canonical catalog's current 2026-12-22 count of 34 in progress and 57 planned. The catalog header and row-level statuses are authoritative; the current 43/48 split supersedes this historical 34/57 snapshot.


## Workspace crosswalk

See [the proposed 91-module to workspace crosswalk](repository-workspace-crosswalk.md). It maps all atomic IDs to the recovered original's 38 workspace destinations, records unmapped workspace scope gaps, and keeps the separate 32-entry legacy register unresolved pending evidence.


## Gradebook partial workflow evidence — 2026-12-12

- The LRN-005 in-progress module now has API-backed assessment submission, independent moderation approval/return, immutable moderation history, and controlled returned-work reopening.
- These increments do not satisfy the full module acceptance criteria. Grading schemes, deterministic weighted results, immutable result snapshots, controlled publication/revocation, student result history, transcript integration and full lifecycle acceptance remain outstanding.
- Historical snapshot (2026-12-21, superseded): 91 total; 28 in progress; 63 planned; 0 fully implemented; 0 verified.


## IAM-001 session lifecycle increment — 2026-12-21

- The browser uses OIDC Authorization Code + PKCE (S256), keeps access tokens in memory, discovers authenticated tenant memberships, supports verified tenant selection, and calls authenticated session/logout endpoints.
- The API revokes the current OIDC access token with a durable MongoDB record and a transactionally written platform audit event; replica-set integration coverage verifies logout, membership response and rejection of subsequent use of the revoked token.
- A focused service test now verifies that logout refuses credentials without a valid token ID/expiry and writes a subject-bound revocation for a valid current session.
- IAM-001 remains **In progress**. Refresh-token rotation, idle/absolute session expiry, account-wide session invalidation, recovery, production IdP provisioning and browser end-to-end acceptance remain outstanding.


## INT-002 webhook intake verification increment — 2026-12-21

A reusable raw-body HMAC-SHA256 verifier is implemented with constant-time signature comparison, bounded timestamp freshness, duplicate-header rejection, bounded payload size, signed header/body identity matching and strict stable-envelope validation. Tests cover tampering, stale timestamps, duplicate headers, mismatched identities and malformed envelopes. INT-002 is **In progress** only: no HTTP intake controller, tenant secret resolver, durable idempotency receipt, replay-monitoring pipeline or replica-set HTTP acceptance is claimed.


## IAM-006 user lifecycle policy increment — 2026-12-21

A deterministic tenant-bound lifecycle policy now creates invitations with bounded seven-day expiry, allows only the invited subject to accept an unexpired invitation, supports active/suspended/reactivated states and terminal deactivation, requires meaningful administrative reasons and rejects stale expected versions. IAM-006 is **In progress** only: invitation token issuance/delivery, identity linking, RBAC/ABAC authorization, MongoDB transactional persistence/audit, session revocation and responsive MAC/MAD workflows remain outstanding.


## IAM-002 MFA assurance and privileged step-up increment — 2026-12-21

The existing trusted OIDC resolver preserves signed ACR/AMR/auth_time context and the platform-admin step-up policy checks explicit MFA method semantics and freshness. Privileged MAC services perform step-up together with grant/scope authorization and transactionally audit both success and denial. IAM-002 remains **In progress**: provider enrollment, challenge, recovery, factor removal, complete sensitive-route inventory and live IdP/browser acceptance remain open.


## OPS-004 backup and restore policy increment — 2026-12-21

A deterministic policy now validates immutable checksum-backed backup manifests, secret-store encryption references, retention chronology, tenant/platform scope, two-person restore approval, RPO and maintenance windows. OPS-004 is **In progress** only: provider storage, scheduling, KMS, restore execution, regular drills, disaster recovery and measured RPO/RTO remain open.


## OFF-002 IndexedDB local persistence increment — 2026-12-21

The approved read-only cache now revalidates tenant/user scope, record kind/key, TTL chronology and sensitive-field constraints on every read; corrupted and expired entries are removed during read or maintenance purge. OFF-002 is **In progress** only: browser E2E, cross-tab coordination, quota/version migrations and durable synchronization/conflict resolution remain open.


## IAM-007 audit event envelope increment — 2026-12-21

A versioned metadata-only audit envelope now validates trusted actor/tenant attribution, action/outcome/resource, correlation and reason; rejects sensitive metadata; and computes a deterministic SHA-256 integrity digest. IAM-007 is **In progress** only: shared transactional writer, producer coverage, keyed tamper evidence, retention/legal hold, searchable audit APIs and full MAC/MAD acceptance remain open.


## MAC-002 platform configuration policy increment — 2026-12-21

A metadata-only revision policy now validates platform/tenant scope, versioned Vercel targets, bounded public values, IAM-008 secret references and independent production approval. MAC-002 is **In progress** only: the MAC configuration workspace, transactional revision store, Vercel sync, drift detection, rollback and post-deploy verification remain outstanding.


## MAD-004 resource utilization and capacity policy increment — 2026-12-21

A deterministic source-attributed capacity evaluation policy validates resource type/unit, capacity, usage, canonical observation windows and sample size; it returns healthy/warning/critical/unknown with headroom and freshness safeguards. MAD-004 is **In progress** only: telemetry ingestion, durable trends, governed resource inventory/threshold registry, MAD workspace, alerts, audit/outbox and replica-set/browser/load acceptance remain outstanding. See [MAD-004 implementation and acceptance record](MAD-004-resource-utilization-capacity.md).


## MAC-005 lifecycle implementation reconciliation — 2026-12-21

MAC-005 is now classified **In progress** based on the existing protected demo-data lifecycle implementation: synthetic TEST/SANDBOX fixture validation, two-person approval, separately executed state transitions, metadata-only inventory and transactional integrity-audited execution. See [MAC-005 acceptance record](MAC-005-demo-data-lifecycle.md). Browser journeys, complete consumer isolation, production-path exclusion, retention/monitoring and exact-head replica-set acceptance remain open.


## Current global research and audit

See [the 2026-12-22 global ecosystem research and implementation audit](../research/ULMS-global-ecosystem-research-and-implementation-audit-2026-12-22.md) for external standards, ecosystem benchmarks, repository implementation evidence, cross-repository reconciliation and parallel delivery priorities.

## Planned-module execution

- [Planned-module execution backlog (2026-12-22)](PLANNED-MODULE-EXECUTION-BACKLOG-2026-12-22.md) enumerates all 2 currently Planned modules and their catalogue dependencies, with parallel delivery lanes and acceptance constraints.
- [FIN-001 fee structure and pricing rules](FIN-001-fee-structure-and-pricing-rules.md) is the detailed module specification and first policy increment. It is now In progress; persistence, APIs, audit/outbox, Finance workspace and end-to-end acceptance remain open.


## Parallel module delivery — 2026-12-22

- **PR #940:** COM-001, LIB-002, LRN-004, LRN-006, REC-001, REC-002, REC-003 and FIN-001 partial increments.
- **PR #945:** FIN-002 append-only student-ledger policy foundation (initial CI exposed stale catalogue assertions; PR #948 corrected them).
- **PR #948:** PPL-004 staff availability/assignment-conflict policy foundation.
- **PR #950:** REC-005 deterministic transcript snapshot policy foundation.
- **PR #951:** PPL-005 document metadata quarantine/release/revocation policy foundation.
- **PR #952:** FIN-003 trusted provider payment-event policy foundation.
- **PR #953:** OFF-003 tenant/device-bound offline mutation-envelope and conflict-outcome policy foundation.
- **PR #955:** LIB-003 tenant-bound circulation/loan lifecycle policy foundation.
- **MAC-001:** active branch with privileged two-person tenant-command authorization; not merged at this checkpoint.

All these increments remain partial and unaccepted. Whole-module acceptance remains evidence-gated; green CI and a policy helper do not establish production completeness.


## Analytics module specifications and implementation status

- [ANA-003 — Secure export and scheduled report delivery](ANA-003-secure-export-and-scheduled-report-delivery.md): In progress after PR #997 merged the first secure-export policy slice. Persistence, worker, managed encryption, artifact storage, COM-003 delivery, API/UI and operational acceptance remain open.
- [ANA-004 — Cross-domain search and discovery](ANA-004-cross-domain-search-and-discovery.md): In progress after PR #993 merged bounded tenant-safe query planning, index projection and source-version policy. Search backend, durable indexing, IAM-004 adapter, API/UI and operational acceptance remain open.


## Operations and reliability — latest partial increments

- **OPS-002 — Centralized logs, metrics and traces:** PR #1007 merged the privacy-safe metric sample policy and regression tests. It validates registered metric names/units/producers, bounded values and windows, low-cardinality dimensions, opaque provenance, strict data-only inputs and duplicate-free batches. No runtime metrics exporter/collector, durable time-series backend, ingestion route, alert delivery or MAD source is included.
- **OPS-003 — Health checks and alert management:** PR #1001 merged strict health-alert input validation; PR #1006 records the post-merge research checkpoint. Durable alert lifecycle, deduplication, notification routing, acknowledgement/silence/escalation/recovery history and incident workflows remain open.

These are partial implementation increments, not whole-module acceptance.


## People and finance module policy foundations

- [PPL-004 — Staff assignments and availability](PPL-004-staff-assignments-availability.md): the merged policy validates trusted-tenant effective-dated staff assignments, IANA timezone and recurring weekly availability, rejects overlapping weekly slots, and reports bounded assignment conflicts. Persistence, approval, authorized API/workspace integration, calendar/DST exceptions and replica-set/browser acceptance remain open.
- [FIN-002 — Student billing and account ledger](FIN-002-student-account-ledger.md): the merged balanced-journal policy validates tenant-bound single-currency double-entry postings using safe integer minor units, idempotency-key shape and immutable normalized records. Durable unique idempotency, chart-of-account reference resolution, MongoDB transactional journal/outbox, posted-state and duplicate-reversal enforcement, transactional persistence, finance APIs/workspaces and reconciliation acceptance remain open.

PR #1010 also merged a pure linked FIN-002 compensating-reversal policy with exact-head CI, CodeQL, dependency review, API container build and repository governance passing. It does not enforce posted-state or one-time reversal at the persistence boundary. These remain partial policy foundations; no production staff scheduling or financial ledger is claimed.


## Post-PR #1009 module register checkpoint

- **PR #1009** synchronized the PPL-004 and FIN-002 specifications. It did not add runtime code; their policy foundations remain those previously merged in PRs #945, #948 and #964.
- **PR #1010** merged the FIN-002 linked compensating-reversal policy with exact-head CI, CodeQL, dependency review, API container build and governance passing. Durable posted-state and one-time reversal enforcement at the persistence boundary remain outstanding.

- [PPL-001 — Student profile management](../people/ppl-001-student-profile-api.md): tenant-scoped student profile API, migration 0055, service/HTTP and student-portal workspace merged in PR #1012; exact-head CI, CodeQL, dependency review, API image and governance passed. The vertical slice is partial; privacy/consent lifecycle and full browser/production acceptance remain open.
- [PPL-002 — Staff and faculty profiles](../architecture/ppl-002-staff-faculty-profiles.md): immutable profile normalization, employment lifecycle/date and affiliation validation, privacy-conscious directory projection. Rebased policy foundation proposed in PR #1013; no persistence/API/workspace acceptance claimed.

- [COM-001 — Announcement API lifecycle](../communications/com-001-announcement-api-lifecycle.md): tenant-scoped draft/scheduled/publish/withdraw API, strict migration 0056, optimistic lifecycle versioning and transactional outbox events; current-mainline proposal PR #1019.
- [COM-001 — Announcement workspace](../communications/com-001-announcement-workspace.md): authenticated communications workspace for tenant announcement authoring, filtering and lifecycle actions; scheduled publication and recipient delivery remain incomplete.


## Research and integration audit — 2026-12-23

See [the full global ecosystem research and implementation audit](../research/ULMS-global-ecosystem-research-and-implementation-audit-2026-12-23.md). It maps external standards, privacy/AI/accessibility obligations and platform architecture findings to all 16 workstreams. It also records the COM-001 gap: policy + strict collection migration 0056 + frontend workspace exist, but the production service/controller, audience verification, independent approval persistence, transactional audit/outbox, scheduler and delivery handoff remain outstanding.


## PPL-003 — Academic responsibilities

The current mainline contains an immutable effective-dated responsibility policy foundation in `services/api/src/people/responsibility-assignments.mjs`, its declaration file and `services/api/test/responsibility-assignments.test.mjs`. It validates responsibility assignments, inclusive/open-ended date ranges, stable responsibility keys and deterministic overlap detection. This is policy-only partial implementation: trusted tenant binding, staff/unit reference validation, versioned MongoDB persistence with concurrent overlap protection, authenticated RBAC/ABAC APIs, independent approvals, audit/outbox, Faculty workspace integration and replica-set/browser acceptance remain outstanding. Historical PR #715 contains duplicate source already present on mainline; do not reintroduce it.


## Latest parallel execution increments — 2026-12-27 UTC

Six separate draft PRs extend ANA-004 (#1175), MAD-001 (#1176), DEV-002 (#1177), LIB-005 (#1178), ANA-003 (#1179) and OFF-003/OFF-004 (#1180). They are security/policy/artifact-metadata increments only; none changes the canonical 91-module count or promotes a whole module to accepted. Exact-head checks are green for #1175, #1176, #1177 and #1179; #1178 was corrected after a test-fixture failure and its fresh checks are pending; #1180 checks are running. See the [parallel execution checkpoint](PLANNED-MODULE-EXECUTION-BACKLOG-2026-12-22.md#parallel-execution-checkpoint--2026-12-27-utc) for scope and remaining work.

The separate WP plugin (#1167), MAC worker lifecycle (#1066), COM-002 (#1171) and Marketing & Advertising Growth (#1174) workstreams remain independent. No draft PR is to be treated as a merged or production-activated module.


## MAC current-mainline proposal — 2026-12-27

[PR #1182](https://github.com/developulms/ulms/pull/1182) ports the MAC deployment-operation foundation onto current mainline and allocates migration 0061 after the existing learning migrations 0059/0060. It adds trusted tenant/actor binding, strict bounded payload snapshots and transactional outbox events. It is draft and unmerged; the worker runtime, privileged queue boundary, provider execution, rollback and operational acceptance remain open. The stale-base #1066 branch retains a migration collision and is not the integration candidate.


## Learning attendance hardening — 2026-12-27

[PR #1183](https://github.com/developulms/ulms/pull/1183) hardens the attendance service request boundary against proxy-backed inputs and adds adversarial tests. It is a partial security increment only; the LRN attendance module remains in progress.


## PPL-004 staff assignment hardening — 2026-12-27

[PR #1184](https://github.com/developulms/ulms/pull/1184) adds proxy-safe staff assignment policy input validation and adversarial tests. This is a partial security increment; PPL-004 remains In progress.


## PPL-003 responsibility assignment hardening — 2026-12-27

[PR #1185](https://github.com/developulms/ulms/pull/1185) rejects proxy-backed responsibility records and arrays before reflection traps execute. It is a partial policy-security increment; PPL-003 remains In progress.


## LRN-001 content policy hardening — 2026-12-27

[PR #1186](https://github.com/developulms/ulms/pull/1186) hardens learning content creation and lifecycle policy against proxy/accessor-backed inputs and untrusted permission arrays. It is a partial policy-security increment; LRN-001 remains In progress.
