# ULMS parallel module execution register — 2026-12-21

**Authority:** `docs/modules/catalog.md` on `main` remains the canonical module inventory.
**Scope:** 91 atomic modules across 16 workstreams. This register coordinates parallel work; it does not mark a module complete.
**Evidence rule:** A draft PR, policy-only implementation, workspace route or catalogue status change is not module acceptance.

## Baseline and reconciliation

The current default-branch catalogue reports 91 modules, 49 In progress, 42 Planned, 0 implemented and verified. The live-acceptance register reports 0 verified. Separate draft PRs currently propose policy or vertical-slice increments (including PPL-002 #876, INT-004 #877, LIB-001 #875/#878, OFF-004 #860, LRN-002 #858 and MAD-005 #857). These changes are not on main and must not be added to mainline totals until merged. Some draft branches edit the same catalogue, traceability files, count assertions and README; they therefore require serial reconciliation rather than blind parallel merges.

## Parallel delivery lanes

| Lane | Workstream scope | Active foundations to continue | Planned work to start when dependencies are available | Required coordination |
|---|---|---|---|---|
| A — platform and identity | PLT-001–006, IAM-001–008 | Tenant context, provisioning, configuration, OIDC/session, MFA, RBAC/ABAC, privileged access, audit and secrets | Complete production IdP/MFA lifecycle, tenant provisioning saga, configuration promotion and MAC-managed environment sync | One shared tenant/identity contract; never fork authorization or audit semantics |
| B — academic core | ACA-001–008 | Calendar, organization, curriculum, course catalogue, offerings, admissions, progression and timetable | Close admission-to-student handoff, capacity/waitlists, scheduling dependencies and progression governance | Preserve academic-term invariants and immutable academic history |
| C — learning and assessment | LRN-001–008 | Activities, assessment, attendance and discussion foundations | LRN-001 course learning workspace; then LRN-002 content, LRN-004 assignments and LRN-006 gradebook in dependency order | Coordinate course membership, content entitlements, submissions and gradebook contracts |
| D — grades and records | REC-001–005 | Result snapshots and publication foundations | REC-001 grade entry → REC-002 independent review → REC-003 release → REC-005 transcript | Do not release unapproved results; preserve attribution, appeals and immutable records |
| E — people and faculty | PPL-001–005 | Student profile and staff-profile policy foundation | Complete PPL-002 API/workspace; then PPL-003 responsibilities, PPL-004 assignments and PPL-005 documents | Effective dates, least privilege, sensitive document controls and independent approvals |
| F — finance and payments | FIN-001–007, INT-001/002/004 | Waiver/reconciliation policies and provider-neutral integration foundations | FIN-001 fees → FIN-002 ledger → FIN-003 payment processing → FIN-004 receipts; FIN-006 refunds; reconcile FIN-007 | Integer minor units, currency isolation, maker-checker approval, idempotency and transactional posting |
| G — library | LIB-001–005 | LIB-001 catalogue API/workspace draft | Complete holdings and lifecycle; then LIB-002 digital entitlements, LIB-003 circulation, LIB-004 holds and LIB-005 fines | Catalogue, inventory, circulation and finance must share stable resource/loan identities |
| H — communication | COM-001–005 | Notice/inbox, templates and preference foundations | Complete COM-001 publishing and COM-002 audience rules; integrate COM-003 delivery and COM-004 templates | Consent/preferences, tenant audience evaluation, safe rendering and delivery receipts |
| I — platform governance | MAC-001–005, MAD-001–005 | MAC security/config/demo-data foundations; MAD health/metrics foundations | Complete tenant lifecycle/configuration governance, MAD operational/financial views and alert lifecycle | MAC commands and MAD observations must share policy, audit and source-attributed metrics |
| J — integration and developer ecosystem | INT-001–005, DEV-001–004 | Provider/event foundations and API contract metadata | Adapter/webhook/payment/hosting orchestration; DEV-002 credentials, DEV-003 SDKs, DEV-004 extension registry | Versioned contracts, scoped credentials, quotas, signature validation and replay protection |
| K — offline and devices | OFF-001–005 | PWA, IndexedDB and conflict-policy foundations | OFF-003 durable sync engine → OFF-004 conflict resolution → OFF-005 device SDK | Never use last-write-wins for grades, identity, enrollment, attendance or finance |
| L — operations and analytics | OPS-001–006, ANA-001–004 | Telemetry, health, backup policy and metric definitions | Durable jobs, metrics/traces, restore drills, deployment controls, incident recovery, reports and exports | Demonstrate tenant-safe observability, restore evidence, RPO/RTO and export controls |

## Immediate dependency-aware sequence

1. Keep active PR streams moving, but serialize merges that touch the shared module catalogue, traceability matrix, live-acceptance register, README or count tests.
2. Finish the prerequisites for learning delivery: course learning workspace (LRN-001), then content (LRN-002), assignments (LRN-004), assessment and gradebook (LRN-005/LRN-006), and grade/record workflows (REC-001–005).
3. Complete staff profile lifecycle (PPL-002) before responsibilities and availability (PPL-003/PPL-004); these unblock timetable staffing and attendance.
4. Complete fee schedules and ledger (FIN-001/FIN-002) before payment, receipts and refunds (FIN-003/FIN-004/FIN-006); use provider adapters and reconciliation only after verified transaction evidence.
5. Complete library catalogue lifecycle and holdings (LIB-001) before digital entitlements, circulation, holds and fines (LIB-002–005).
6. Complete durable offline queue (OFF-003) before user-facing conflict resolution (OFF-004) and device SDK registration (OFF-005).
7. Build reporting/export (ANA-001/ANA-003) on governed metric definitions (ANA-002) and authenticated delivery channels.

## Module acceptance gate (mandatory for all 91)

A module can be called verified only when all applicable evidence is attached to its acceptance record:

- Canonical module ID, scope, dependencies, owner, API and dedicated user workflow are explicit.
- Authenticated tenant context is derived from trusted identity; caller-supplied tenant identifiers are rejected.
- RBAC/ABAC, privileged approval, validation, audit and transactional outbox are enforced at the server boundary.
- MongoDB Native persistence has strict validators, tenant-scoped indexes, versioned migrations and transaction boundaries appropriate to the invariant.
- Idempotency, optimistic concurrency, duplicate delivery, retry, rollback, recovery and retention are tested.
- Unit, service, API, cross-tenant negative, replica-set integration and browser E2E tests pass on the exact proposed commit.
- Responsive/PWA behavior and WCAG 2.2 AA checks include keyboard, focus, screen-reader semantics, reflow, error recovery and mobile interaction.
- Documentation, module catalogue, frontend traceability, live-acceptance register and roadmap are synchronized.
- Required CI, security scanning, review and deployment smoke evidence pass. A green unit test alone is insufficient.

## Parallelism and merge safety

- Parallelize independent module code and tests; do not parallelize conflicting edits to shared catalogues, manifests, migrations or application route registries without explicit integration ownership.
- Use one migration sequence and check for duplicate migration numbers before merge.
- Keep dependent frontend PRs blocked until their backend contracts are on the target branch.
- Rebase or recreate stale branches after prerequisite merges; re-run exact-head CI after every rebase.
- Keep PRs draft until scope, tests, security and acceptance boundaries are clear. Merge only after required checks and review pass.
- Do not claim production deployment, external provider verification, original-repository synchronization or live replica-set acceptance without fresh evidence.

## Research inputs to keep in the engineering backlog

- 1EdTech Edu-API, LTI 1.3/LTI Advantage, OneRoster, QTI, Caliper, CASE, CLR, Open Badges and Common Cartridge.
- Erasmus Without Paper and ESCI+ mobility interoperability, including European identity/wallet evolution.
- OIDC/OAuth 2.0/JWT, key rotation, scoped claims and provider-neutral federation.
- WCAG 2.2 AA, PWA lifecycle, IndexedDB quota/migration and offline conflict safety.
- GDPR data minimisation, purpose limitation, retention, access/export and audit evidence.
- MongoDB replica-set transaction semantics, unique-index races, rollback, retry and restore drills.

This register is a coordination artefact. It does not certify conformance to external standards or claim that any open draft PR is merged or accepted.

## Live execution refresh — 2026-12-22

This dated section supersedes the stale 49/42 baseline above. The canonical docs/modules/catalog.md on main and its synchronized frontend data are authoritative.

### Verified mainline baseline

- Canonical catalogue: **91 unique modules across 16 workstreams**.
- Current row-level status: **64 In progress, 27 Planned, 0 fully implemented and verified**.
- Status labels do not measure completed functionality: every In progress module remains subject to lifecycle, integration, security and acceptance gates.
- Current main commit observed: ba3587faa83082401a4c15243961134503c9a53d.
- Current open pull requests observed: 62. The 91-module umbrella delivery PR #686 remains draft and is not merged.
- The last observed completed CI run on main, commit d648bc02c86ebb2936f32dc1dee5c3b2a75ac8bd, passed workspace install, frozen lockfile, typecheck, workspace build and tests; its CI job also started and passed the three-member MongoDB replica set. This does not certify the newer main commit or production deployment.
- Newer main-head checks were still running when inspected. Do not label their result successful until the exact-head runs finish.

### All 27 Planned modules — live disposition

The 27 Planned IDs at this checkpoint are:

| Workstream | Planned modules |
|---|---|
| Learning | LRN-001, LRN-004, LRN-006 |
| Grades and academic records | REC-001, REC-002, REC-003, REC-005 |
| People | PPL-004, PPL-005 |
| Finance | FIN-001, FIN-002, FIN-003, FIN-004, FIN-006 |
| Library | LIB-002, LIB-003, LIB-004, LIB-005 |
| Communications | COM-001 |
| MAC | MAC-001, MAC-003 |
| MAD | MAD-001 |
| Developer ecosystem | DEV-002 |
| Offline/device | OFF-003, OFF-005 |
| Analytics/search | ANA-003, ANA-004 |

Open draft PR coverage was observed for 25 of these 27 planned IDs. These are proposals, not merged implementation or acceptance:

| Module | Open draft PR(s) observed | Next action |
|---|---|---|
| LRN-001 | #689 | Integrate workspace with course membership and live API |
| LRN-004 | #729 | Complete assignment lifecycle and replica-set/browser acceptance |
| LRN-006 | #694 | Complete gradebook integration with REC workflows |
| REC-001 | #722 | Complete authorized score entry, immutable attribution and tests |
| REC-002 | #723 | Complete independent review and approval lifecycle |
| REC-003 | #725 | Implement release/revoke lifecycle; documentation alone is insufficient |
| REC-005 | #718 | Complete transcript generation, provenance and integrity verification |
| PPL-004 | #719 | Integrate assignments/availability with timetable and staffing |
| PPL-005 | #730 | Complete protected document lifecycle, access and retention |
| FIN-001 | #707 | Complete versioned fee schedules and policy evaluation |
| FIN-002 | #728 | Complete persisted balanced ledger and posting invariants |
| FIN-003 | #733 | Complete provider execution, webhook verification and reconciliation |
| FIN-004 | None observed | Start receipt and payment-confirmation workflow after FIN-003 |
| FIN-006 | #740 | Complete refund/adjustment lifecycle and maker-checker posting |
| LIB-002 | #699, #704 | Reconcile duplicate same-branch proposals; retain one authoritative PR |
| LIB-003 | #702 | Complete loan/return/renewal lifecycle |
| LIB-004 | #706 | Complete reservation queue, expiry and notification integration |
| LIB-005 | #735 | Complete fine assessment, dispute and finance posting |
| COM-001 | #759, #761, #766 | Reconcile API, publishing contract and workspace into one ordered vertical slice |
| MAC-001 | #727 | Implement privileged tenant-administration lifecycle, not only its acceptance document |
| MAC-003 | #844 | Complete policy versioning, approval, activation and audit |
| MAD-001 | #744 | Connect health snapshot to authoritative platform telemetry |
| DEV-002 | #741 | Complete credential issuance, rotation, revocation, scopes and quotas |
| OFF-003 | #708 | Complete durable replay, idempotency, retry and recovery |
| OFF-005 | None observed | Start trusted device enrollment/revocation and SDK lifecycle after OFF-003 |
| ANA-003 | #757 | Complete export authorization, delivery and scheduled-job lifecycle |
| ANA-004 | #703 | Complete tenant-safe search across authorized domains |

PR status and branch content must be rechecked immediately before any merge. PR #686 is a broad draft delivery branch; its 396 KB diff touches shared workflow configuration, the application shell, catalogue/workspace wiring and many module surfaces. It must be decomposed or reviewed by file ownership and dependency, not blindly merged as one batch.

### Parallel execution plan — keep independent lanes moving

1. **Learning and records:** continue LRN-001/004/006 and REC-001/002/003/005 in dependency order. Use one canonical course/enrollment context and immutable grade/result provenance. Release results only after authorized review.
2. **Finance:** advance FIN-001 and FIN-002 foundations in parallel where contracts permit; integrate FIN-003, FIN-004 and FIN-006 only after ledger and payment idempotency contracts are stable. Never treat provider attempt policy as settled payment.
3. **Library:** reconcile LIB-002 duplicate PRs, then complete LIB-003/004/005 with a shared holdings/loan identity and finance integration.
4. **People and timetable:** continue PPL-004/005 in parallel with academic scheduling, but keep staff availability and sensitive-document authorization contracts shared and versioned.
5. **Communication:** merge COM-001 API, publication and UI as one reviewed vertical slice; do not merge competing branches that each modify the same workspace/routes/catalogue.
6. **MAC/MAD and developer:** MAC-001/003 and MAD-001 must use shared privilege, approval, audit and telemetry services. DEV-002 credentials must be scoped, revocable and tenant-bound.
7. **Offline/device:** OFF-003 durable queue first; OFF-005 enrollment/SDK can develop contract tests in parallel but must not claim device sync acceptance before queue/replay and conflict gates pass.
8. **Analytics/search:** ANA-003 and ANA-004 may progress in parallel against governed ANA-002 metric/data-access contracts; exports and search must enforce tenant and field-level authorization.

### Integration ownership and merge safety

- One integration owner must serialize changes to the canonical catalogue, frontend traceability matrix, live-acceptance register, README, migration sequence and global route registry.
- Module branches may implement independent service/UI/tests in parallel, but shared files are rebased and merged serially.
- Resolve duplicate PRs for LIB-002 and COM-001 before promotion.
- Check every branch against current main, migration numbering, workspace scripts and API contracts. Run exact-head CI after every rebase.
- Do not merge draft PRs. Promote only after scope review, required checks, tenant-negative tests, replica-set integration, frontend accessibility and documentation synchronization.
- Keep production deployment, external provider verification, original-repository writes and standards certification explicitly unclaimed until separately evidenced.

### Fresh global research inputs to engineering decisions

- **1EdTech:** Edu-API is the higher-education data exchange boundary; LTI 1.3/LTI Advantage, QTI 3, Caliper, CASE, CLR, Open Badges and Common Cartridge should be separate bounded adapters. OneRoster is relevant where K–12 exchange is required, not as a substitute for higher-education Edu-API. Sources: https://standards.1edtech.org/ and https://www.1edtech.org/specifications
- **Security verification:** use OWASP ASVS 5.0.0 as a testable application-security requirement baseline; turn applicable controls into CI and acceptance checks. Source: https://asvs.owasp.org/
- **MongoDB:** use multi-document ACID transactions where cross-document invariants require them; test rollback, retry, concurrency, unique-index races and replica-set behavior. Source: https://www.mongodb.com/docs/manual/core/transactions/
- **Higher-education lifecycle:** benchmark SIS capabilities across admissions, student success, finance, advising and institutional decision-making, not only LMS course delivery. Source: https://www.ellucian.com/products/student/student-information-systems
- **Accessibility:** WCAG 2.2 AA remains an end-to-end target, requiring manual keyboard, screen-reader, focus, reflow and mobile checks in addition to automated scans. Source: https://www.w3.org/TR/WCAG22/

This refresh updates execution coordination only. It does not change module scope or promote any module from Planned/In progress to verified complete.


## Live status delta — 2026-12-22 (after FIN-004 policy merge)

The canonical module register now contains **91 modules: 66 In progress, 25 Planned, 0 fully implemented and verified**. This supersedes the earlier 64/27 snapshot above.

- **FIN-004 — Receipts and payment confirmations:** the verified-receipt policy, tests and acceptance-boundary document are now merged on main (PR #932). It is an initial implementation increment only; persistence, trusted settlement integration, authenticated API, transactional audit/outbox, replica-set and browser acceptance remain outstanding. FIN-004 moves from Planned to In progress.
- **OFF-005 — Device SDK and device registration:** main already contains a pending enrollment/lifecycle policy and Ed25519 proof-of-possession challenge/verifier with tests. These are policy/security foundations, not a production registry. Trusted one-time challenge consumption, persistence, authenticated API, device-bound sessions, SDK interfaces, MAC/MAD inventory and full acceptance remain outstanding. OFF-005 moves from Planned to In progress.

The remaining **25 Planned IDs** are: LRN-001, LRN-004, LRN-006, REC-001, REC-002, REC-003, REC-005, PPL-004, PPL-005, FIN-001, FIN-002, FIN-003, FIN-006, LIB-002, LIB-003, LIB-004, LIB-005, COM-001, MAC-001, MAC-003, MAD-001, DEV-002, OFF-003, ANA-003, ANA-004.

All 91 modules remain unverified and none is production-accepted. The row-level canonical catalogue, structured frontend data, traceability matrix and integrity tests must be updated together. Historical snapshots above remain historical; this delta is the latest status authority.


## Live mainline correction — 2026-12-26

This section supersedes every earlier dated status count in this register when describing the current primary-repository main branch. The current authoritative source is `docs/ULMS-91-Module-Catalog.md` at blob `4bf37394858916cacd7f053ac6dc3c6a1be1da09`.

- **91 atomic modules / 16 workstreams**
- **91 In progress / 0 Planned / 0 fully implemented and verified**
- **0 modules have been reported as fully live-accepted.**
- The all-In-progress classification means work has started or a partial foundation exists; it does not mean all module requirements are implemented.
- The register's 2026-12-21 and 2026-12-22 counts are historical snapshots and must not be used as current totals.
- The current catalog row-level acceptance text remains authoritative for module-specific gaps. A module's status must not be upgraded based on a draft PR, policy-only function, UI route, mock, or passing unit test alone.

### Current parallel increment under verification

- COM-002 audience targeting PR #691 has a tenant-scoped audience-policy API, strict persistence/migration, notice-workspace editor and focused tests. Its acceptance gaps remain recipient resolution, dispatch-time audience enforcement, recipient preview, live cross-tenant delivery tests and authenticated browser E2E.
- Stacked PR #1169 adds a fail-closed scheduling/publication guard: a notice cannot be scheduled or immediately published without an explicit audience policy, and lifecycle outbox events carry that policy ID. Exact-head governance, dependency-review, API-container, CodeQL and continuous-integration workflows all completed successfully for head `c334db66efe78d2130fb6a7da6547a3187a21592`. CI success is evidence for this increment, not COM-002 completion.
- Both PRs remain draft because the parent vertical slice still has acceptance work outstanding. Do not merge the stacked child independently or imply that audience delivery is complete.

### Repository and acceptance discipline

- Keep the 91-module register, frontend catalogue mirror, workstream execution register and live-acceptance register synchronized in one reviewed change when shared files are touched.
- Keep the original repository's implementation and CI evidence separate from the development repository's evidence; shared module IDs do not establish code parity.
- Continue independent workstreams in parallel, but serialize changes to shared catalogue files, migration numbering, manifests, application route registries and authorization grants.
- A module can move to verified only after exact-head CI/security checks, authenticated API and browser E2E, MongoDB replica-set and cross-tenant negative tests, accessibility checks, operational recovery evidence and institutional acceptance are recorded as applicable.
