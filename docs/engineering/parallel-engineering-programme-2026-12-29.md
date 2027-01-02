# ULMS parallel engineering programme checkpoint — 2026-12-29

This is the primary repository's execution checkpoint for the 91-module programme across 16 workstreams. It records a live baseline and acceptance controls; it does not declare modules complete.

## Programme controls

- Preserve all 91 canonical modules and all 16 workstreams. Continue active and planned/partial work in parallel.
- Keep the two repositories architecture-native: primary services/api, packages/, lower-case docs/; companion apps/api, upper-case DOCS/.
- The 91-module register's latest inspected snapshot records 91 In Progress, 0 Planned and 0 fully verified. In Progress means partial/active delivery, not completion.
- Do not infer completion from scaffolds, routes, mocks, documentation or isolated green unit tests.

## Parallel work lanes

1. Platform/tenant foundations; 2. identity/access; 3. academic administration; 4. learning operations; 5. grades/records; 6. student/staff/faculty; 7. finance/payments; 8. library; 9. communications; 10. MAC; 11. MAD; 12. integrations/orchestration; 13. developer APIs/SDKs; 14. offline/device; 15. operations/reliability/deployment; 16. analytics/reporting/search.

Advance each lane from policy/scaffold foundations toward authenticated domain services, tenant-scoped MongoDB persistence, controlled migrations/indexes, transaction-coupled audit/outbox, idempotency/concurrency/recovery, accessible frontend journeys, telemetry/runbooks and replica-set acceptance.

## Acceptance gates

A module remains In Progress until applicable evidence proves complete lifecycle behavior, authentication and authorization, immutable tenant scoping, durable persistence, audit/event coupling, failure recovery, unit/contract/replica-set tests, frontend acceptance, operational readiness and synchronized documentation. Production claims additionally require live authenticated deployment and end-to-end evidence. External credentials and tenant policy decisions remain explicit dependencies.

## Repository reconciliation

Refresh open PR base ancestry, stacked dependencies, review threads and exact-head CI before promotion. Preserve drafts where review or acceptance is incomplete. Port behavior and tests deliberately; never wholesale-copy incompatible repository architecture. Record exact commits, changed paths, test evidence and workflow IDs. Keep companion parity status explicit for every primary increment.

## Verified baseline at initial checkpoint

Primary main head inspected: 2a0a56256490a52e73e58d7db3e258116a6ebffc. Companion main head inspected: ffc8f09bd4d77efad96691d32e0ddad6c08fe30d. Tree-entry counts and open-PR counts are inventory signals only, not completion measures.
## Live follow-up — 2026-12-29 00:20 UTC

A fresh GitHub read after this checkpoint confirmed additional parallel implementation branches and exposed a necessary distinction between the checkpoint baseline and current repository activity.

### Newly observed primary implementation PRs

- #1330 — MAC configuration snapshot proxy-boundary rejection.
- #1329 — finance payment-event history detachment and validation.
- #1328 — financial-award evidence boundary hardening.
- #1327 — LRN-007 attendance identifier type guards.
- #1326 — LIB-001 catalogue subject/schema alignment.
- #1325 — FIN-006 persisted refund idempotency-key validation.

All six were open and draft at the time of this follow-up. They are focused increments, not module acceptance.

### Newly observed companion implementation PRs

- #460 — finance prior payment-event snapshot/validation parity.
- #459 — FIN-006 persisted refund idempotency-key validation parity.

Both were open and draft at the time of this follow-up. Companion PR #460 provides a direct parity signal for primary PR #1329; the other new primary changes still require explicit companion parity review.

### Execution controls

- Keep both repositories moving in parallel; do not treat the companion as a passive mirror.
- For each new primary change, record whether companion parity is required, already implemented, blocked by architecture differences, or intentionally primary-only.
- Review exact PR heads, diffs, required checks and base ancestry before merging or declaring acceptance.
- Prioritize security-sensitive evidence snapshots, proxy/accessor rejection, identifier validation, persisted idempotency and cross-tenant authorization boundaries across every affected workstream.
- The observed open-PR inventory remains subject to refresh; PR counts are workload signals, not completion metrics.
## Exact-head verification and companion parity — 2026-12-29 00:24 UTC

### Primary PRs with successful exact-head workflows

- #1330, head `0b3ca5742fbd207b1ba15d8cbbb1a54b9233ebee`: ULMS CI, API container image, CodeQL, dependency review and repository governance succeeded.
- #1329, head `66c215141e2dc3a4bdcd683aeb3438a84d6b1927`: the same five workflows succeeded.
- #1328, head `6f3c3fc715e9ee506f8c623981b4107fd0206993`: the same five workflows succeeded.
- #1327, head `7020730567135f30b1fc9d708ce73b0199bdd56a`: the same five workflows succeeded.
- #1326, head `da288dddf57c72479b27a27d1b6cb75386f311ec`: the same five workflows succeeded.
- #1325, head `c04da531dc7387b4e7707201c7c44a02f6df95d6`: the same five workflows succeeded.

### Companion PRs with successful exact-head workflows

- #460, head `4bb451f79b0c7e35ba3856f7b4e2061f009daaaf`: ULMS CI, CodeQL, dependency vulnerability audit and repository governance succeeded.
- #459, head `aa7355e5028a0512fa7133df0a6dcea9c03bcd5e`: the same four workflows succeeded.

### New companion MAC implementation

- #461 adds `apps/api/src/platform/platform-config-registry-policy.ts` and adversarial tests in `platform-config-registry-policy.spec.ts`, as the companion-native counterpart to primary #1330.
- Exact head: `6d52f5a2b5380c6d565a433bc509166883801cb1`.
- At the time of this checkpoint refresh, its checks were queued/in progress; no passing result is claimed.
- This is a validation-policy foundation only. It does not yet wire persistence, authenticated MAC commands, tenant authorization, audit/outbox, or frontend workflows.

All PRs listed above remain drafts. Green focused workflows do not establish module acceptance or authorize merging. Continue review, exact-head verification, integration and cross-repository parity before promotion.
### MAC parity correction — 2026-12-29 00:25 UTC

Companion PR #461 received a follow-up correction after its first exact-head typecheck identified an array-length descriptor typing error. The source now reads the array length through `Object.getOwnPropertyDescriptor(value, 'length')?.value`.

- Corrected PR head: `386f95ed844545d93d4abbe593cb37ff794dd760`.
- The earlier intermediate head `6d52f5a2b5380c6d565a433bc509166883801cb1` had a failing TypeScript check; that head is superseded and must not be treated as passing.
- New exact-head checks for the corrected commit were queued/in progress at this refresh. No success is claimed until they complete.
- Keep PR #461 draft; inspect the latest typecheck, unit-test, build, CodeQL, dependency and replica-set results before any promotion.

### Companion MAC parity CI regression and correction — 2026-12-29 00:26 UTC

Companion PR #461's full ULMS CI on head `386f95ed844545d93d4abbe593cb37ff794dd760` revealed an over-escaped digit-class expression in array-key validation. The API test suite reported three failures in the new policy tests (valid array normalization, sparse-array error matching, and node-budget error matching); lint and typecheck passed, and the MongoDB replica-set/audit-rollback job passed. The expression was corrected and committed to the companion PR as `e63711507698a2da802f9b75544c9102c6db74f0`. Its exact-head `verify` and `mongo-replica-set` checks were still running at the time of this note. Do not treat the companion parity increment as green until all exact-head checks complete. The companion checkpoint records the same correction; no primary source code was changed by this follow-up.


### Companion MAC array-budget test correction — 2026-12-29 00:27 UTC

Companion PR #461's corrected source head `e63711507698a2da802f9b75544c9102c6db74f0` reduced the earlier policy-test failures to one. The remaining failure was an error-message mismatch for a 2,001-element array: the bounded-array guard correctly rejected the input but did not use the node-budget wording asserted by the test. The guard was aligned with the explicit maximum-node-count error and committed in the companion as `d16375805a0e9f3b10d968e1c2e2a5fd67a6d82d`. New exact-head CI had not yet started when recorded. This change remains a focused MAC policy increment, not a complete MAC configuration lifecycle.


### PLT-003 companion persistence-schema parity increment — 2026-12-29 00:31 UTC

Companion PR #461 now includes a native MongoDB persistence schema counterpart to primary migration 0058: strict `platform_configurations` collection validation, platform/tenant scope and tenantId constraints, unique revision and current-revision indexes, and history lookup. It is registered as companion migration version `202612290002` in the companion `schema-migration-runner.ts`, with migration and runner tests. The migration requires the strict platform audit foundation and fails closed on validator drift. It does not claim atomic revision promotion, authorization, audit/outbox transaction coupling, MAC API/UI or Vercel sync. Exact-head CI is pending; PLT-003 remains in progress and unaccepted.


### FIN financial-award companion parity increment — 2026-12-29 00:45 UTC

Companion PR #462 adds a native `apps/api` financial-award policy counterpart to primary PR #1328. It adds immutable draft proposal and independent approval-evidence validation, strict own-data-property snapshots, proxy/accessor rejection, maker-checker separation, bounded references and dates, plus Jest regression coverage. The companion had no financial-award policy implementation on `main`; this is a scoped policy foundation only. It does not complete tenant authorization, funding/eligibility resolution, persistence, approval workflow, audit/outbox, API/UI or production acceptance. Exact-head CI was queued when recorded; PR remains draft.

### PLT-003 companion CI follow-up — 2026-12-29 00:45 UTC

Companion PR #461 has successful exact-head ULMS CI, CodeQL, repository governance and replica-set test results at `a72baa8f7884d32ea169e43ea4bab4c5f2edeccf`. Dependency vulnerability audit remains pending, so the PR remains draft and is not accepted.

 
### LIB-001 companion schema alignment — 2026-12-29 01:10 UTC

Companion PR #455 now mirrors the primary library create-command contract more closely: accession number, title, creators and material type are required; material type uses the same five supported values; ISBN is normalized and checksum-validated; subjects are optional; creator/subject limits and title/accession/year boundaries match primary service constraints. This is a validation-policy parity increment only. Catalogue persistence, holdings/circulation lifecycle, transactional audit/outbox, API/UI integration and acceptance remain incomplete. Exact-head companion CI is running.

### FIN financial-award verification corrections — 2026-12-29 01:10 UTC

Companion PR #462's first full CI run found a date regex escaping defect and then a lint violation for control-character regex use. Both were corrected. Code review also identified that revoked Proxy detection must occur before `Array.isArray`; the policy now follows that order and includes revoked-proxy regression tests. Latest exact head: `60b89de71141ac466e1b18c87a15fa0e6a203b77`. Fresh CI remains pending; do not mark the policy or FIN module accepted.

 
### LIB-001 ISBN fixture correction — 2026-12-29 01:20 UTC

Companion PR #455's first full test run identified an invalid ISBN-10 fixture in the new test. Replaced it with a checksum-valid ISBN-10 example; the implementation still enforces the same ISBN checksum rules as the primary service. Exact current head: `abc8279c29bfaf13c773eae17f3d9aec1019f144`. Fresh CI is queued/running; no acceptance claim.

 
### PLT-003 MAC registry CI completion — 2026-12-29 01:25 UTC

Companion PR #461 exact-head checks at `a72baa8f7884d32ea169e43ea4bab4c5f2edeccf` are all successful, including dependency audit, CodeQL, canonical register validation, ULMS CI and MongoDB replica-set. The PR remains a draft, unmerged and unaccepted pending review and the remaining MAC configuration lifecycle/API/UI, audit/outbox, Vercel synchronization and end-to-end acceptance.

 
### FIN financial-award policy CI completion — 2026-12-29 01:30 UTC

Companion PR #462 exact-head `60b89de71141ac466e1b18c87a15fa0e6a203b77` passes ULMS CI, MongoDB replica-set, CodeQL, dependency audit, canonical register validation and TypeScript/JavaScript analysis. The earlier red runs are retained as diagnostics, not misreported as green. PR remains draft, unmerged and unaccepted pending review and the full financial-award lifecycle/API/UI/authorization/persistence/audit integration.

 
### LIB-001 cross-repository verification completion — 2026-12-29 03:55 UTC

Companion PR #455 exact head `abc8279c29bfaf13c773eae17f3d9aec1019f144` passes ULMS CI, replica-set, CodeQL, dependency audit, canonical register validation and TypeScript/JavaScript analysis. Primary PR #1326 exact head `da288dddf57c72479b27a27d1b6cb75386f311ec` passes workspace install/typecheck/build, production API image, dependency review, CodeQL, governance and analysis. Both remain draft and unaccepted pending the remaining library lifecycle integration and acceptance gates.

### FIN-003 payment-event history adversarial test parity — 2026-12-29 03:55 UTC

Added matching primary/companion regression cases for unsupported prior event type, invalid amount/currency, malformed and inconsistent timestamps, unsupported verification method, empty verification identity and revoked nested event proxies. Existing detached-snapshot, duplicate event ID and accessor protections remain covered. Primary PR #1329 head: `188b0fb10379997bb398a2ee40b39d6ebbcf5361`; companion PR #460 head: `6756ba8a20382e5cf4640fe5ddb7104e250b9a85`. Exact-head workflows have just been triggered and are pending/running. Earlier green checks apply to earlier commits only.

 
### LRN-007 attendance service hardening and parity gap — 2026-12-29 04:05 UTC

Primary PR #1327 exact head `7020730567135f30b1fc9d708ce73b0199bdd56a` passes CodeQL, production API image, dependency review, workspace install/typecheck/build, TypeScript/JavaScript analysis and governance. It hardens non-string identifier rejection and the BSON signed-32-bit revision ceiling with adversarial tests. A companion source search found the attendance policy and catalogue documentation but no companion tenant-scoped AttendanceService implementation. This is a documented repository parity gap; do not fabricate parity by adding an unused helper. A companion-native service implementation and its transactional session/roster/correction/audit/outbox lifecycle remain planned. LRN-007 is not complete or accepted.


## Live mainline revalidation — 2026-12-29 04:47 UTC

This update supersedes the initial main-head and inventory observations above where they differ. It is a read-only GitHub revalidation; it does not merge or accept any module.

- Primary `developulms/ulms` main: `ecd544397e1b41b6e3c66b02390ab3a81d944a2b` (LRN-007 attendance identifier/revision-boundary hardening).
- Companion `helloinnovators4/ulms` main: `74379ea756b6bab2ac744eb9ff47107605dfc75d` (finance payment-event history validation).
- Exact-main push workflows inspected for both heads are green. Primary: ULMS CI, API container image, CodeQL and repository governance. Companion: ULMS CI, CodeQL, repository governance and dependency vulnerability audit. These checks validate the inspected commits, not all open PRs or all 91 modules.
- Recursive main trees: 1,403 paths in primary and 610 in companion; neither response was truncated.
- Current open PR inventory: 44 primary and 22 companion. All 66 observed PRs are drafts. Preserve their dependency stacks and review them individually; do not bulk-merge or close them.
- Both current frontend catalogues contain exactly 91 unique modules across 16 workstreams, all 91 recorded as In progress, 0 Planned, and 0 Accepted/verified. In progress is a delivery-state label, not evidence of completion.
- Five catalogue acceptance descriptions remain different between repositories: LRN-007, PPL-001, COM-002, OFF-002 and OPS-001. IDs, names, dependencies and status values match for these records; reconcile the acceptance evidence semantically before changing either copy.
- The 29 December baseline therefore remains an active dual-repository programme, not a finished or production-accepted product. Continue implementation in parallel, keep architecture-native changes, and attach exact-head tests and parity evidence to every increment.



### PLT-003 persisted JSON-value schema parity increment — 2026-12-29 06:14 UTC

Primary draft PR #1334 adds forward migration 0067 rather than rewriting the already-versioned migration 0058. The policy accepts JSON-compatible scalar, array and object values, while the original primary MongoDB validator accepted only objects. Migration 0067 upgrades the strict validator to the policy's supported BSON value domain, enforces platform/null versus tenant/string scope consistency and the BSON int32 revision ceiling, and fails closed on validator drift, missing strict foundations or legacy scope-inconsistent records. It preserves the existing indexes and is idempotent when the exact target validator is already installed. Regression tests cover registration after 0066, upgrade, idempotency, drift, prerequisites and legacy-data preflight. Primary PR #1334 head: `6b99a50be94c6f551893931321e2340bd4b1dc4e`; all five required workflows were queued at the time of this note, so no passing claim is made. Companion PR #461 already carries the equivalent broad BSON value validator and platform/tenant scope constraints; its latest policy/migration test head `0de148a3587ff733522da643d666217565e1c578` passes ULMS CI, CodeQL, dependency audit and repository governance. Companion PR #461 remains draft. PLT-003 remains In Progress: authenticated MAC API/UI, trusted platform/tenant authorization, atomic revision promotion, transaction-coupled audit/outbox, Vercel synchronization and replica-set/browser acceptance are not delivered by this schema increment.


## CI verification update — 2026-12-29

The latest primary PLT-003 forward-migration PR head `b9ae2ae27bbf3a60b666aaa352ad5c2d91e8d755` has now completed all five observed GitHub Actions workflows successfully: Dependency review, ULMS API container image, ULMS continuous integration, CodeQL, and Repository governance. This supersedes the earlier queued/in-progress observation for that exact head. PR #1334 remains a draft and has not been merged. These checks are commit-scoped CI/security/governance evidence only; they do not establish live replica-set, authenticated API, MAC UI, Vercel synchronization, or end-to-end acceptance. PLT-003 remains In progress.


## Additional parallel module hardening — 2026-12-29

- REC-001 primary PR #722 (`feature/rec-001-attributed-grade-entry`): hardened migration 0060's score-history validator with `additionalProperties: false`, and added a regression assertion that the collection rejects unknown fields while retaining strict/error validation. Latest branch head observed: `008994f00d8e3b64fe9a6029aba7a3743b352840`. This is a draft PR; exact-head CI has not yet been observed for the new head. The score-history permission remains claim-driven and must be explicitly granted by institutional authorization policy; do not assume all lecturers receive it.
- OFF-002 primary PR #705 (`feature/off-002-tenant-isolated-indexeddb-cache`): hardened nested offline array validation to reject sparse arrays and accessor-backed indices without invoking getters; added regression tests. Latest branch head observed: `8fc172d21d97753274bef2a3038f63d42af0f21c`. CI was queued/pending at the last observation; no pass is claimed.
- Companion OFF-002 parity PR #466 adds the matching accessor/sparse-array regression tests against the companion implementation, which already uses descriptor-based array snapshots. Latest head: `b7fe7b9f8db41e0f0eeb1d964fbb2a9e15e65c0d`; draft, CI not yet verified.

These are incremental implementation/test improvements, not module completion. Browser IndexedDB, authenticated scope wiring, encryption/key lifecycle, sync acceptance, role grants, replica-set and E2E validation remain open.


## Exact-head verification refresh — 2026-12-29 06:29 UTC

- **OPS-001 primary PR #721:** current head `19fcd5cfc38d1d5685a442a99bcd1e475dff93e1`; all eight recorded exact-head checks completed successfully, including workspace install/typecheck/build, governance documents, dependency review and CodeQL. The PR description was corrected to reflect this evidence. Durable MongoDB job persistence, worker lifecycle, leases/retries/dead-letter handling, replica-set concurrency/crash recovery, cross-tenant negatives and MAC/MAD observability remain outstanding.
- **OFF-002 primary PR #705:** current head `8fc172d21d97753274bef2a3038f63d42af0f21c`; ULMS CI and CodeQL completed successfully; repository governance remains pending. The PR description now records this exact-head state. Its branch is currently reported non-mergeable; investigate/reconcile branch divergence before any merge consideration.
- **OFF-002 companion PR #466:** current head `b7fe7b9f8db41e0f0eeb1d964fbb2a9e15e65c0d`; all eight recorded exact-head checks passed, including canonical register verification, dependency audit, CodeQL, verification and MongoDB replica-set jobs. Its PR description now records the completed checks. This remains regression-test parity, not OFF-002 acceptance.
- **REC-001 primary PR #722:** current head `008994f00d8e3b64fe9a6029aba7a3743b352840`; no exact-head check runs were recorded at this refresh. No CI pass is claimed.
- **PLT-003:** primary PR #1334 retains five successful exact-head workflows; companion PR #461 retains its successful exact-head CI/security/governance results.

All affected PRs remain drafts and unmerged. The 91-module scope remains intact; no module is marked complete from these increments. This refresh updates CI evidence only and does not replace replica-set, authenticated browser/API, operational lifecycle or live deployment acceptance.


## Additional cross-repository policy-boundary hardening — 2026-12-29 06:31 UTC

Companion repository parallel work now includes three additional security increments, each independently checked against its exact head:
- **Finance evidence policies — companion PR #457**, head `ab85ac88a85e86d0c449772cceed0afbfed21ef4`: revoked-Proxy checks now precede array reflection across payment receipt, reconciliation, refund and student-account-ledger policies. Regression coverage includes revoked records and arrays. All eight exact-head checks passed, including CodeQL, dependency audit, canonical-register verification and MongoDB replica-set jobs.
- **ACA-007 — companion PR #456**, head `9714c5cfa762eb49d12032ef506e8c579fce6714`: progression policy/evidence snapshots fail closed on revoked proxies and hostile reflection inputs. All eight exact-head checks passed, including MongoDB replica-set jobs. Policy persistence, institutional approval, service wiring, appeals and live acceptance remain open.
- **FIN-006 — companion PR #454**, head `c56135833b356520308be5125b6aaae245e3048d`: current refund transition records are re-snapshotted and validated before lifecycle field access. All eight exact-head checks passed, including MongoDB replica-set jobs. Durable refund reservations, transactional ledger/outbox, authenticated provider outcomes and browser/HTTP acceptance remain open.

These PRs are still drafts and unmerged. Passing replica-set workflow jobs are evidence for their tests, not proof of complete module lifecycle acceptance. The primary repository has corresponding current-main hardening in selected areas (including FIN-004 receipt and FIN-007 reconciliation); semantic parity across all finance policy boundaries still requires review rather than assuming wholesale equivalence.


## OFF-002 branch reconciliation finding — 2026-12-29 06:32 UTC

The primary OFF-002 PR #705 branch comparison against its declared base `execution/91-module-planned-delivery-20261220` is **diverged**: 30 commits ahead and 15 behind, merge base `a979154a1d11e016a257989cd2716c9d89754b64`. GitHub reports the PR non-mergeable. The PR description now records this precise condition. No force-push, blind rebase or merge was attempted; reconciliation must preserve the offline cache/sync implementation and the newer canonical programme state. Its exact-head CI and CodeQL pass, while repository governance remains queued.


## Learning and results delivery refresh — 2026-12-29 06:34 UTC

The current primary mainline canonical catalogue at `docs/ULMS-91-Module-Catalog.md` (commit `4bf37394858916cacd7f053ac6dc3c6a1be1da09`) contains 91 unique module rows: **91 In progress / 0 Planned / 0 fully implemented and verified**. These are execution labels; none of the 91 modules is accepted as complete. The 30/61 split in older feature branch descriptions is historical and must not overwrite current mainline status.

- **REC-002 — PR #723**, head `bb5ba6811be855888af44e6ffa02bc16015ce2e4`: six of six exact-head checks passed. Dedicated permissioned review queue, bounded submitted-assessment reads, response metadata minimization, transactional outbox read event and moderation workspace queue state are implemented. Branch is 34 ahead / 2 behind its REC-001 base (merge base `b71431331ba0d3a36efcc1932d41c102ebb4fd7a`); GitHub currently reports mergeable, but it remains a stacked draft. Institutional role mapping, full approval segregation, replica-set concurrency, browser acceptance and publication lifecycle remain open.
- **LRN-006 — PR #694**, head `1d63b4b960084abe71529caf9825969b3ad833a9`: six of six exact-head checks passed. Tenant-scoped assignment grading schemes, immutable grade recording, strict MongoDB validators/indexes, transactional outbox, responsive Teaching & Learning workspace and input-boundary hardening are present. Branch is 29 ahead / 7 behind its COM-004 template-versioning base (merge base `155c3be3a7c49d5a7b824bccd9aa289a826d15f0`); GitHub reports mergeable, but it remains stacked. Student result visibility, delegation/regrade/appeals, rubric expansion and live replica-set/browser acceptance remain open. The old 30/61 branch count was corrected in the PR description.
- **FIN-006 — PR #740**, head `8163934a67e6974e8a4849a9af60860ef11cce73`: CodeQL, governance and TypeScript/JavaScript analysis passed, but workspace install/typecheck/build failed. Branch is 20 ahead / 13 behind its declared execution base and is non-mergeable. The PR description now explicitly corrects its stale prior pass claim; diagnose build failure and reconcile before promotion.
- **FIN-003 / LIB-005 — PR #1270** merged to primary main on 2026-12-27. It rejects unrecognized ISO currency codes in payment intents, normalized provider outcomes and library fine assessments; this is a merged policy hardening increment, not full module acceptance.

Do not merge stacked draft branches merely because their feature-level CI passes. Reconcile dependencies and canonical catalogue changes first. All acceptance counts remain 0 verified.


## Companion implementation parity gap — 2026-12-29 06:35 UTC

The companion repository's open 91-module programme PR #291 still documents historical 25 In progress / 66 Planned status and identifies multiple primary-only implementations. It does not contain the new REC-002 review-queue or LRN-006 assignment-gradebook service/workspace implementation. The companion canonical catalogue itself is 91 rows at 91 In progress / 0 Planned / 0 verified complete, but that status parity is not code parity. Port these modules through companion-native NestJS/TypeScript services, MongoDB migrations and UI/test architecture; do not copy primary files blindly or claim parity until implementation and CI evidence exist.


## Live merge and mainline verification — 2026-12-29 (latest refresh)

This section supersedes earlier draft/open-PR statements where the same PRs have since been merged or closed. It records repository state, not module acceptance.

### Primary repository — merged increments

- PR #1330 — MAC configuration snapshot hardening: proxy-backed configuration snapshots are rejected before reflective inspection. Merge commit: `3a9c5c1928f4a364321f0e28c6e8409c4eeffcba`.
- PR #1328 — financial-award evidence boundary hardening. Merge commit: `3fda64773b39b270fc0f30a5fd3a6bbc05186592`.
- PR #1327 — LRN-007 attendance identifier type guards and signed BSON int32 revision exhaustion protection. Merge commit: `ecd544397e1b41b6e3c66b02390ab3a81d944a2b`.
- PR #1326 — LIB-001 catalogue subject validation aligned to persisted schema constraints. Merge commit: `0e2fae3c7e978d43c129e9a11f7eddcf7fde8679`.
- PR #1325 — FIN-006 persisted refund idempotency-key validation. Merge commit: `1ef761a2b9eb7167db3d7035425b3e6a95527a0b`.
- PR #1329 was closed without merging; its payment-event history validation/test changes were reconciled into the current mainline independently. Do not count it as a merged PR.

Primary mainline inspected: `b4373d09f18b1eead67a5aa756b3d4b2d7367a49`. Exact-main push workflows on this commit: ULMS continuous integration, API container image, CodeQL and repository governance all succeeded.

### Companion repository — merged increments

- PR #461 — companion-native MAC platform configuration registry and strict persistence policy. Merge commit: `80c429149a3737be9bf08341a4fccfaf08dd0d24`.
- PR #457 — revoked-Proxy rejection across finance evidence policy boundaries. Merge commit: `0b0a8a42dbdc466596d6d8b495c9b533b293a414`.
- PR #456 — ACA-007 revoked progression evidence proxy rejection. Merge commit: `0cec3e4ac2bbfdc14fe339a7043aecb4f9afedcc`.
- PR #454 — FIN-006 refund transition evidence snapshot validation. Merge commit: `fc4eee1759b0dd9ba0c6d4efecd5a39275b4ee69`.
- PR #459 — FIN-006 persisted refund idempotency-key validation. Merge commit: `93cdd7b6447f7c7fb14df7fe68976b4d729a3c91`.
- PR #466 — OFF-002 sparse/accessor-backed offline array regression coverage. Merge commit: `e6cc867cf52aa813b7e45bdc13fe0fd0475e8348`.

Companion mainline inspected: `fc4eee1759b0dd9ba0c6d4efecd5a39275b4ee69`. Earlier companion mainline checks and PR exact-head checks are recorded above; do not infer a new post-merge check result from a pre-merge run.

### Acceptance and parity boundary

These merges deliver policy, validation, migration and regression-test increments only. They do not complete FIN-006 refunds/ledger posting, LIB-001 full circulation, LRN-007 attendance lifecycle, ACA-007 progression approvals, OFF-002 encrypted authenticated browser synchronization, MAC authenticated control-plane APIs/UI, or any of the 91 modules. Keep all module acceptance states unchanged until the full service, tenant authorization, persistence, transaction/audit/outbox, frontend, replica-set and operational acceptance evidence exists. Companion parity is implementation-specific; the primary LRN-007 attendance service remains a documented parity gap until a companion-native lifecycle exists.


## FIN-006 refund-policy CI correction — 2026-12-29 12:06 UTC

A log-level review of the failed workspace test job for primary FIN-006 PR #740 (previous head `8163934a67e6974e8a4849a9af60860ef11cce73`) isolated four failures to the shared UTC-instant parser in `services/api/src/finance/refund-adjustment-policy.ts`. Its `String.replace` callback treated the full match as the optional fractional-seconds capture, so valid whole-second and fractional timestamps were incorrectly rejected. The parser now names the full-match argument separately and pads only the captured fractional part.

- Fix commit: `37d785a7a674ce9cad54a05061e43853d24d7c7e` on `feature/fin-006-refund-adjustment-policy`.
- Regression tests already cover whole-second and one-, two- and three-digit fractional UTC seconds, plus impossible dates.
- New exact-head CI was triggered at 2026-12-29 12:06 UTC. At this checkpoint, the three-member MongoDB replica-set startup was still in progress; the test fix is **not yet CI-verified**.
- PR #740 remains draft and based on the stale execution branch. Do not merge or claim FIN-006 complete; reconcile its feature branch and finish durable refund reservation, IAM/MFA approval, ledger/outbox, provider and browser/replica-set acceptance.


## Further parallel policy hardening — FIN-003 / LIB-005 / FIN-006 — 2026-12-29 12:20 UTC

- **FIN-006 refund approval policy:** primary PR #740 head `37d785a7a674ce9cad54a05061e43853d24d7c7e` fixes a timestamp-normalization callback bug found by inspecting the failed test logs (four UTC timestamp tests had failed on the previous head). Exact-head ULMS CI, CodeQL and repository governance now all report success. The PR remains a draft and non-mergeable because its declared base is the stale execution branch; this policy increment is not module acceptance.
- **FIN-003 payment attempt / LIB-005 fine policy:** primary PR #733 now uses the runtime's recognized ISO 4217 currency set for both payment intent/provider outcome checks and library fine assessment, instead of accepting any three uppercase letters. Existing tests explicitly reject `ZZZ`, so the prior regex contradicted the test contract. The two policy files were updated in commits `8545b32ed181641b75ef196b4761aeef2b1063c8` and `5ded290a1b60c798b51530efe70d6d756118f4ff`; the latter is the current branch head. Exact-head ULMS CI, CodeQL and repository governance were queued at 12:20 UTC; no pass is claimed yet.
- PR #733 remains draft on the stale execution base. Durable payment idempotency, provider authentication, ledger/outbox posting, reconciliation, tenant authorization and replica-set acceptance remain outstanding; library fines still require persisted institutional policy, authorized assessment/waiver, ledger posting and library lifecycle integration.

These are policy correctness increments only. Do not mark FIN-003, FIN-006 or LIB-005 complete and do not promote stale stacked branches without dependency reconciliation.


## Current-main reconciliation — currency policy and CI refresh — 2026-12-29

- **FIN-003 / LIB-005 currency validation:** the canonical `main` branch has now been independently inspected. Both `services/api/src/finance/payment-attempt-policy.ts` and `services/api/src/library/library-fine-policy.ts` already use `Intl.supportedValuesOf("currency")` membership rather than a three-letter regex. Both current-main test files already reject `ZZZ`; payment provider-outcome validation also rejects an unsupported currency. The policy correction is therefore present on current main; the older stacked PR #733 must not be promoted.
- PR #1270 was already merged on 2026-12-27 (merge commit `bcc041028cbb2b7fc21efe42c07a865b504b0f33`). Its six checks passed on head `d13bec1244d32ed964715a7db47865ea82901541`: CodeQL, dependency review, TypeScript/JavaScript analysis, production API image, workspace install/typecheck/build and required governance documents. Current-main inspection independently confirms both policy implementations and the `ZZZ` regression coverage are present. The branch's later comparison against the much newer mainline showed historical divergence; it is not an outstanding merge candidate.
- **FIN-006:** corrected timestamp parser commit `37d785a7a674ce9cad54a05061e43853d24d7c7e` has three successful exact-head checks: ULMS CI, CodeQL and repository governance. The draft remains stacked on the historical execution base and non-mergeable; this does not establish refund persistence, ledger reversal, provider disbursement or module acceptance.

This reconciliation records verified current-main state and branch safety. It does not mark FIN-003, LIB-005 or FIN-006 complete.


## Correction — PR #1270 merge state — 2026-12-29
GitHub's authoritative PR metadata confirms #1270 was already merged on 2026-12-27 at merge commit `bcc041028cbb2b7fc21efe42c07a865b504b0f33`. The earlier wording describing it as an open duplicate/non-mergeable candidate was incorrect and is superseded. The six successful checks and current-main source/test verification remain valid.

## ANA analytics privacy hardening — 2026-12-29

- **ANA metric-definition policy:** primary PR #1338 adds the sensitive-field classifier to aggregation value and time fields, closing a privacy gap where dimensions were guarded but fields such as student email, learner phone, person name, credentials, national identifiers and birth dates could still be selected for metric aggregation/time. Regression tests cover both value and time positions and retain safe business-field behavior.
- Exact PR head: `5b34718b84dad505d2121151965955950d460d43`. Five required checks were queued at the initial exact-head observation; no CI pass is claimed yet. PR #1338 is draft and targets current `main`.
- Companion repository does not yet contain the matching ANA metric-definition policy/test files, so source parity cannot be claimed. The change is documented here pending a matching companion implementation or explicit evidence that the companion has a different canonical analytics layout.
- This is a policy-definition increment only. Metric persistence, query execution, tenant enforcement, runtime minimum-cohort enforcement, dashboards, export controls and live acceptance remain outstanding. ANA remains In progress.

- Follow-up on primary PR #1338: the exact head is now `cbfc8eebcd3b21b38e968de21d06be4047ca3c8e`. The classifier also tokenizes camelCase paths, closing bypasses such as `studentEmail`, `primaryPhoneNumber`, `fullName`, `userId`, `nationalIdentifier`, `passportNumber` and `contactAddress`. The five exact-head workflows were queued on the refreshed head; no pass is claimed yet. Companion parity remains open because the matching ANA policy files are absent there.


## ANA follow-up — institutional report input hardening — 2026-12-29

- **ANA-001 primary PR #1339:** added strict own-data-property snapshots for report definitions and report-column records, and descriptor-based bounded snapshots for required-permission, column and dimension arrays. Proxy checks occur before reflective operations; accessors, revoked proxies, sparse arrays, array subclasses/decorations, symbol/unknown properties and unsupported prototypes fail closed. Regression tests verify getters are not invoked.
- Exact current PR head: `935e5c34ccb51dbbdad342a4c2ad5cbfc7bdb7fa`. At the latest observation, review dependency was queued and governance, TypeScript/JavaScript analysis, and workspace install/typecheck/build were running. No CI pass is claimed yet. PR #1339 is draft and targets current `main`.
- Companion repository still has no matching ANA institutional-report-definition policy/test files in its current tree; no source parity is claimed. This checkpoint is mirrored as documentation only.
- **ANA-004 PR #1338:** exact head `cbfc8eebcd3b21b38e968de21d06be4047ca3c8e` now has all five required workflows successful (dependency review, ULMS CI, repository governance, API container image and CodeQL). The PR remains draft and its policy-only increment does not complete ANA-004.
- ANA-001 remains in progress: persistence/versioning, query execution, tenant-scoped service/controller authorization, runtime cohort enforcement, audit/outbox, export delivery, dashboards and live acceptance remain outstanding.


## MAC-003 hostile-input hardening — 2026-12-29

- **Primary PR #1340** adds descriptor-based immutable snapshots and proxy rejection to the existing security-policy command, privileged context, approval and current-policy boundaries. Approval arrays reject holes, accessors, proxies and custom properties without invoking getters. Regression tests cover revoked/throwing proxies, hidden properties and accessor non-invocation.
- Exact head: `77e19148d00a85d3ccbdbb6f574d88d4bbebefcd`. Initial exact-head CI observation: Review dependency changes: queued; Build production API image: queued; Analyze TypeScript and JavaScript: queued; Workspace install, typecheck and build: queued; Required governance documents: queued. PR is draft, unmerged, and remains a policy hardening increment; authenticated MAC workspace, persistent policy registry, live IAM grant lookup and transaction-coupled audit/outbox are not implemented by this change.

## ANA CI refresh — 2026-12-29

- ANA-004 PR #1338 exact head `cbfc8eebcd3b21b38e968de21d06be4047ca3c8e`: CodeQL: success; Review dependency changes: success; Required governance documents: success; Build production API image: success; Workspace install, typecheck and build: success; Analyze TypeScript and JavaScript: success. It remains draft and policy-only.


## ANA-001 test correction — 2026-12-29

- First workspace run for PR #1339 exposed a CommonJS test syntax error (TypeScript-only `as any`) in the newly added hostile-array regression case; 1,619 of 1,620 API tests passed, with the single test file failing to parse. The test was corrected to use ordinary JavaScript property assignment.
- Corrected exact head: `b55247de926368816297ecf03b96d2989e7eec45`. Latest check observation: Required governance documents: queued; Workspace install, typecheck and build: queued; Analyze TypeScript and JavaScript: queued; Review dependency changes: queued; Build production API image: queued. No new-head CI pass is claimed until the rerun completes.
- ANA-001 remains draft and incomplete; the test correction does not change module acceptance status.


## Exact-head CI completion — ANA-001 and MAC-003 — 2026-12-29

- **ANA-001 primary PR #1339**, exact head `b55247de926368816297ecf03b96d2989e7eec45`: all five observed exact-head workflows succeeded — ULMS continuous integration, API container image, CodeQL, dependency review and repository governance. This supersedes the earlier queued/running observation. PR remains draft and unmerged. The strict report-definition input-boundary increment does not implement report persistence/versioning, query execution, tenant authorization, runtime cohort enforcement, audit/outbox, export delivery, dashboards or live acceptance. ANA-001 remains In Progress.
- **MAC-003 primary PR #1340**, exact head `77e19148d00a85d3ccbdbb6f574d88d4bbebefcd`: all five observed exact-head workflows succeeded — ULMS continuous integration, API container image, CodeQL, dependency review and repository governance. PR remains draft and unmerged. This is hostile-input hardening only; authenticated MAC workspace, persistent policy registry, live IAM grants, transaction-coupled audit/outbox, tenant administration UI and deployment integration remain outstanding. MAC-003 remains In Progress.
- **ANA-004 primary PR #1338**, exact head `cbfc8eebcd3b21b38e968de21d06be4047ca3c8e`: all six observed workflows succeeded, including TypeScript/JavaScript analysis. It remains draft and unmerged. Companion ANA source parity is not present in the inspected tree.
- These are commit-scoped workflow results, not full module acceptance or production evidence. No module status is promoted; replica-set, authenticated API/browser lifecycle, transaction/audit/outbox, operational and cross-repository parity gates remain applicable.


## Live repository reconciliation — 2026-12-29 17:00 UTC

### Mainline snapshot
- Primary `developulms/ulms` main: `b87ecbba5c246d6eb40dfd31b787b322020df873` (latest observed commit 2026-12-29 08:38:53 UTC); recursive tree: 1,406 entries.
- Companion `helloinnovators4/ulms` main: `7f155d4bf49438940ddc1cab184f8661616feddd` (latest observed commit 2026-12-29 08:38:56 UTC); recursive tree: 616 entries.
- Open pull requests observed: primary 47; companion 18. These counts describe the review queue, not implementation completion.
- The latest canonical 91-module catalogue snapshot inspected still records 91 In Progress, 0 Planned and 0 fully verified. This is the current label distribution, not a claim that 91 modules have complete implementations.

### Exact-head checks revalidated
- Primary PR #1340 / MAC-003 hostile policy-input hardening, head `77e19148d00a85d3ccbdbb6f574d88d4bbebefcd`: ULMS continuous integration, API container image, CodeQL, dependency review and repository governance all completed successfully.
- Primary PR #1339 / ANA-001 report-definition input hardening, head `b55247de926368816297ecf03b96d2989e7eec45`: the same five observed pull-request workflows completed successfully.
- Primary PR #1338 / analytics metric sensitive-field guard, head `cbfc8eebcd3b21b38e968de21d06be4047ca3c8e`: the same five observed pull-request workflows completed successfully in this recheck.
- All three PRs remain draft and unmerged. Focused exact-head CI success is not module acceptance; preserve the outstanding persistence, authenticated authorization, tenant isolation, transaction-coupled audit/outbox, frontend, operational and live-deployment gates.

### Cross-repository parity findings
- The companion main tree has a native platform configuration policy foundation under `apps/api/src/platform/platform-config-registry-policy.ts`, but no matching security-policy-administration policy, institutional report-definition policy or analytics metric-definition policy was found in the inspected tree.
- Primary #1340, #1339 and #1338 therefore have explicit companion parity work outstanding. Do not copy primary repository paths blindly: implement against companion `apps/api` modules, Jest conventions, native authorization/audit services and existing API boundaries.
- The companion's existing first-party learning-event policy is not a substitute for governed metric definitions or report definitions.

### Next parallel execution queue
1. Close the three identified companion policy parity gaps with native implementations and adversarial tests; run companion typecheck, Jest, build, CodeQL, dependency audit and repository governance on exact heads.
2. Refresh the primary #686 stacked 91-module execution branch and all open implementation PRs for base ancestry, merge conflicts, review threads and exact-head workflows before promoting any branch.
3. Continue finance refund/payment persistence and ledger atomicity; grade-entry/review/publication integration; library catalogue-to-circulation lifecycle; offline queue/conflict/replay; communications delivery/outbox; tenant-aware job execution; and MAC/MAD authenticated operational lifecycle in parallel.
4. Reconcile every accepted increment into the canonical 91-module catalogue, 16-workstream registers and both repositories' frontend/API traceability. Keep module status In Progress until complete acceptance evidence exists.

### Evidence boundary
This update records read-only repository and workflow observations plus explicit parity gaps. It does not claim that code was changed in all workstreams, that any of the three draft PRs was merged, or that any module or production deployment is accepted.


## Companion parity implementation opened — 2026-12-29 17:06 UTC

- Companion PR [#469](https://github.com/helloinnovators4/ulms/pull/469), head `934478ee6ec728e19f4d795e4b6e0c4c21616453`, adds native `apps/api/src` counterparts for the three primary policy increments recorded above: MAC security-policy administration, ANA institutional report-definition validation and ANA metric sensitive-field protection.
- Six files were added: three policy modules and three Jest regression suites. The work is on companion branch `parity/ana-mac-policy-hardening-20261229`; the PR is open, draft, unmerged and currently mergeable.
- Companion ULMS CI for the exact head was observed In Progress at 17:06 UTC. No passing result is claimed until the workflow completes. The PR remains draft pending full test/build/security checks and review.
- The new policy modules remain validation foundations; persistence, authenticated service/controller wiring, tenant-scoped runtime enforcement, transaction-coupled audit/outbox, analytics query execution and end-to-end MAC/reporting journeys remain outstanding.

## Documentation checkpoint workflow status — 2026-12-29 17:06 UTC
- Primary documentation PR #1324 exact-head ULMS CI was still In Progress; dependency review, CodeQL and repository governance had completed successfully. Do not mark the documentation PR fully green yet.
- Companion documentation PR #458 exact-head ULMS CI, CodeQL, dependency vulnerability audit and repository governance were all observed successful.
- These are documentation-checkpoint workflow results and do not alter any module's acceptance status.


## Exact-head workflow status correction — 2026-12-29 17:08 UTC

This entry supersedes the earlier checkpoint's workflow summary for the documentation PRs because both documentation branches received a second commit after the first check.

- Primary documentation PR #1324, latest head `3226cff8c71d6ed7c29f1b38a214148f982e645e`: dependency review and repository governance succeeded; ULMS continuous integration and CodeQL were still In Progress. No full green status is claimed.
- Companion documentation PR #458, latest head `c66afab395024918677492462b82fe7242b84d96`: dependency vulnerability audit and repository governance succeeded; ULMS CI and CodeQL were still In Progress. No full green status is claimed.
- Companion implementation PR #469, head `934478ee6ec728e19f4d795e4b6e0c4c21616453`: repository governance and dependency vulnerability audit succeeded; CodeQL and ULMS CI were still In Progress. A second ULMS CI run was also In Progress. No test/build/security acceptance is claimed until all exact-head runs finish.

All three PRs remain draft. Do not infer completion from queued/running jobs or mergeability metadata.
