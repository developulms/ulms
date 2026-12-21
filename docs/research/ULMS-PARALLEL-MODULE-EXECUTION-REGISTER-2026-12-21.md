# ULMS parallel module execution register — 2026-12-21

**Authority:** `docs/modules/catalog.md` on `main` remains the canonical module inventory.
**Scope:** 91 atomic modules across 16 workstreams. This register coordinates parallel work; it does not mark a module complete.
**Evidence rule:** A draft PR, policy-only implementation, workspace route or catalogue status change is not module acceptance.

## Baseline and reconciliation

The current default-branch catalogue reports 91 modules, 52 In progress, 39 Planned, 0 implemented and verified. The live-acceptance register reports 0 verified. Recent mainline merges: LIB-001 API/migration #875, PPL-002 profile policy #880 and INT-004 payment policy #883. Follow-on or parallel draft work remains in #886 (library workspace), #858 (learning content), #860 (offline conflict policy), #857 (MAD financial metrics) and #844 (MAC security policy). Superseded drafts #876, #877 and #878 were closed. Shared catalogue/traceability edits are serialized and exact-head checks are required.

## Parallel delivery lanes

| Lane | Workstream scope | Active foundations to continue | Planned work to start when dependencies are available | Required coordination |
|---|---|---|---|---|
| A — platform and identity | PLT-001–006, IAM-001–008 | Tenant context, provisioning, configuration, OIDC/session, MFA, RBAC/ABAC, privileged access, audit and secrets | Complete production IdP/MFA lifecycle, tenant provisioning saga, configuration promotion and MAC-managed environment sync | One shared tenant/identity contract; never fork authorization or audit semantics |
| B — academic core | ACA-001–008 | Calendar, organization, curriculum, course catalogue, offerings, admissions, progression and timetable | Close admission-to-student handoff, capacity/waitlists, scheduling dependencies and progression governance | Preserve academic-term invariants and immutable academic history |
| C — learning and assessment | LRN-001–008 | Activities, assessment, attendance and discussion foundations | LRN-001 course learning workspace; then LRN-002 content, LRN-004 assignments and LRN-006 gradebook in dependency order | Coordinate course membership, content entitlements, submissions and gradebook contracts |
| D — grades and records | REC-001–005 | Result snapshots and publication foundations | REC-001 grade entry → REC-002 independent review → REC-003 release → REC-005 transcript | Do not release unapproved results; preserve attribution, appeals and immutable records |
| E — people and faculty | PPL-001–005 | Student profile foundation; PPL-002 staff-profile proposal/approval policy merged (#880), with full API/workspace still outstanding | Complete PPL-002 API/workspace; then PPL-003 responsibilities, PPL-004 assignments and PPL-005 documents | Effective dates, least privilege, sensitive document controls and independent approvals |
| F — finance and payments | FIN-001–007, INT-001/002/004 | Waiver/reconciliation policies; INT-004 immutable payment-intent policy merged (#883), with provider runtime/persistence/callback integration outstanding | FIN-001 fees → FIN-002 ledger → FIN-003 payment processing → FIN-004 receipts; FIN-006 refunds; reconcile FIN-007 | Integer minor units, currency isolation, maker-checker approval, idempotency and transactional posting |
| G — library | LIB-001–005 | LIB-001 tenant-scoped catalogue API/migration merged (#875); tenant-safe frontend contract/workspace under follow-on PR #886 | Complete holdings and lifecycle; then LIB-002 digital entitlements, LIB-003 circulation, LIB-004 holds and LIB-005 fines | Catalogue, inventory, circulation and finance must share stable resource/loan identities |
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


## Evening checkpoint — 2026-12-21

Mainline status is **52 In progress / 39 Planned / 0 verified complete**. LIB-001, PPL-002 and INT-004 have each received a merged partial implementation slice; none is accepted as complete. The next immediate work is to finish the LIB-001 client contract and tenant-safe workspace (PR #886), continue LRN-002 and OFF-004 independently, complete MAD-005 metrics/alerts and reconcile MAC-003 migration numbering before integration. Keep migration numbers unique: main currently registers 0053 communication preferences and 0054 library catalogue.
