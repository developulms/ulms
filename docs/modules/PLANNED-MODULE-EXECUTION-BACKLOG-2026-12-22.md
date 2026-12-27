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


## Verified merge reconciliation — 2026-12-27

The following current-mainline increments have now merged after exact-head checks passed: #1166 (University Gateway OIDC/self-service foundation), #1175 (ANA-004 search input security), #1176 (MAD-001 health snapshot security), #1177 (DEV-002 credential input security), #1178 (LIB-005 charge evidence validation), #1179 (ANA-003 export metadata policy), #1180 (OFF-003/OFF-004 sync/conflict input security), #1182 (MAC deployment operation lifecycle foundation), #1183 (LRN attendance input security), #1184 (PPL-004 staff assignment input security), #1185 (PPL-003 responsibility assignment input security), and #1186 (LRN-001 content policy input security).

These are twelve merged implementation increments, not twelve completed modules. All affected module acceptance states remain In progress. The canonical module catalogue has been synchronized byte-for-byte to the original repository; runtime source parity has not been achieved. See the 2026-12-27 checkpoint in the canonical catalogue for merge SHAs and bounded scope.


## Parallel execution continuation — 2026-12-27 (latest)

### Additional merged increments
- Development #1189 / original #399: ACA-007 academic progression policy hardened and architecture-aware port merged. Pending grades, active appeals and unresolved transfer credits remain human-review blockers; no automatic adverse action.
- Development #1190: MAC-004 provider registry API and strict MongoDB Native migration 0062 merged. This initial increment is metadata-only, requires platform grant/recent MFA, stores secret references only, and writes integrity-hashed audit evidence.
- Development #1191: FIN-006 refund policy hardening merged; Proxy-backed records are rejected before reflection and payment-event/prior-refund arrays are snapshotted as dense own-data arrays.
- Development #1192 / original #400: PLT-006 tenant regional settings policy and browser formatting foundation merged in both repositories.
- Original #398: LRN-001 learning activity input-boundary hardening merged.

### MAC-004 lifecycle safety follow-up — open, not accepted
The merged #1190 registry initially permitted active/suspended registration with a single hosting grant + MFA. This does not satisfy the existing MAC-004 policy contract requiring independent approval before activation. Follow-up PR #1193 merged as `cbbab8c8dde1c62a6a8512e70f12784c9eb0faae` after exact-head CodeQL, governance, dependency review, API image, typecheck/build and tests passed. It restricts new registrations to draft and expands the strict lifecycle validator in migration 0063. No provider is activated or connected; independent activation/suspension/retirement approval, credential broker, adapters, deployment execution and rollback remain outstanding.

### Original repository parity
- ACA-007 policy port merged in original PR #399 after CodeQL, canonical-register, dependency, both verify and both replica-set workflows passed.
- PLT-006 server policy port merged in original PR #400 after exact-head CodeQL, register, dependency, verify and replica-set checks passed.
- LRN-001 policy hardening merged in original PR #398.
- Original regional formatting helper additionally protects tenant currency from caller option override.
- MAC-004 provider registry and FIN-006 refund-policy implementation have not yet been ported to the original repository. Do not infer runtime parity from the synchronized catalogue.

### Programme accounting
The canonical catalogue still contains 91 unique modules; all 91 are labeled In progress and 0 are verified through the live-acceptance register. The label is a roadmap classification, not a completion claim. The catalogue source and mirror were fetched with matching blob SHA `67f9365b31017a0b3de8f5fe6766fdde782092af` after the MAC-004 lifecycle correction note was added. The two repositories retain different runtime source layouts and require architecture-aware subsystem ports.


## Latest mainline verification — 2026-12-27

- Development `main` at `a73f74ac1f9baa05349187edaf9f21db905ffc4a`: repository governance, ULMS continuous integration and CodeQL push workflows all completed successfully.
- Original `main` at `f5c43907e2941982ae529a580447d5f98720d8cb`: repository governance, ULMS CI, dependency vulnerability audit and CodeQL push workflows all completed successfully.
- These are mainline workflow results for the observed commits. They do not replace exact-head module-specific replica-set/browser acceptance or production/live acceptance.
- Latest continuation also includes development PR #1193 (MAC-004 draft-only registration safety correction) merged as `cbbab8c8dde1c62a6a8512e70f12784c9eb0faae`; original PR #399 (ACA-007 policy port) merged as `b541260dc1d5dc4ac65b552edfd5cf137aaf42fb`; and original PR #400 (PLT-006 server policy port) merged as `61e2fe9139ade43ea3b817e3ccf1398075288640`. Earlier entries describing these PRs as open or pending are superseded by their merge records.
