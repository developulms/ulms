# ULMS parallel engineering checkpoint — 27 December 2026

## Scope and accounting

This checkpoint covers the whole 91-module programme and all 16 workstreams. The current development mainline catalogue labels all 91 modules **In progress**, with 0 Planned and 0 fully implemented and verified. These labels mean active or partial delivery, not completion. No module is promoted by this checkpoint; live production acceptance remains unverified.

Both repositories are part of one ULMS product but have independent histories, package/toolchain choices, source layouts and acceptance evidence. Reconcile by reviewed subsystem and file, not wholesale tree copying.

## Verified current-mainline changes observed

The following development-repository changes were confirmed from GitHub PR metadata:

- PR #1271 merged: CI workspace test execution reliability; exact-head CI, CodeQL, dependency review, governance and API image checks passed.
- PR #1269 merged: MAC-002 approval-to-sync policy binding. This is a policy increment; persisted configuration, authenticated privileged actor/MFA, secret resolution and live Vercel sync remain outstanding.
- PR #1270 merged: FIN-003 and LIB-005 supported ISO currency validation, including rejection of unsupported codes. Payment provider, ledger, loan-state and fine lifecycle acceptance remain outstanding.
- PR #1275 merged: documentation record for safe selective reconciliation of stacked branches.
- PR #1276 remains open and non-mergeable: LRN-001 verified active course-offering picker. Four observed exact-head workflow groups (ULMS CI, CodeQL, repository governance and dependency review) passed. The branch is 6 commits ahead and 4 behind main and is reported diverged; reconcile onto current main, rerun exact-head checks and re-evaluate mergeability before merge.
- PR #691 remains an open draft stacked on an older LRN branch: COM-002 audience targeting policy/editor. Its exact-head CI, CodeQL, dependency review, governance and API image workflows were observed successful, but its stacked base and overlap with newer mainline work require selective reconciliation. Recipient-resolution and dispatch acceptance must be verified against current main; do not merge the stack wholesale.
- PR #699 remains an open draft stacked on ANA-001: LIB-002 digital resources. No exact-head workflow runs were returned in the inspected result. Provider allowlists/entitlements, lifecycle controls, cross-tenant replica-set acceptance and browser E2E remain open.

These PR descriptions are not a substitute for rechecking source code and exact-head CI before accepting changes. In particular, do not confuse the older COM-002 PR #691 with the separate mainline COM-002 increment recorded as PR #1169 in the parity register.

## Cross-repository reconciliation

The current parity register records 91 matching module IDs and identical ID/workstream/name/dependency/status metadata across both catalogues. Acceptance/evidence descriptions differ for 36 modules:

ACA-001, ACA-006, ACA-007, ACA-008, ANA-003, COM-001, COM-002, COM-003, COM-005, DEV-002, FIN-002, FIN-003, FIN-006, IAM-004, INT-001, INT-002, LIB-003, LIB-004, LIB-005, LRN-001, LRN-002, LRN-007, MAC-004, OFF-002, OFF-003, OFF-004, OPS-001, OPS-002, PLT-001, PLT-003, PLT-006, PPL-001, PPL-002, PPL-003, PPL-004 and PPL-005.

For each row, trace claims to current mainline source, tests, migrations and exact-head workflow evidence in both repositories. Preserve repository-specific valid history. Update both catalogues only after the row is reconciled; do not infer that the longer description is automatically more authoritative.

The canonical 16-workstream registers are stored at different native paths:
- Development: `docs/roadmap/16-workstream-frontend-execution-register-2026-12-19.md`
- Original: `DOCS/ULMS-16-Workstream-Frontend-Execution-Register.md`

The overview/status presentation differs. Align status and evidence summaries for all 16 workstreams without discarding detailed historical records.

## Parallel execution lanes

1. Platform tenancy, provisioning, configuration and feature controls.
2. Identity, OIDC, MFA, privileged access, RBAC/ABAC and audit.
3. Academic calendar, hierarchy, curriculum, offerings and admissions.
4. Learning, course spaces, assignments, assessment, gradebook and results.
5. People, staff/student profiles, HR and responsibilities.
6. Records, transcripts, retention and document lifecycle.
7. Finance, fees, ledger, payments, refunds, scholarships and reconciliation.
8. Library catalogue, holdings, circulation, digital resources and fines.
9. Communications, preferences, audiences, delivery and receipts.
10. Integrations, interoperability, APIs, webhooks and provider adapters.
11. Analytics, governed metrics, reporting and exports.
12. MAC privileged platform control plane.
13. MAD platform health and operational intelligence.
14. PWA, offline data, device identity and durable synchronization.
15. Workers, observability, backup, restore and disaster recovery.
16. Developer APIs, SDKs, extensions and deployment lifecycle.

## Acceptance and merge rules

- Keep module status In progress until all applicable lifecycle, API/UI integration, authorization, tenant-isolation, persistence, audit, accessibility, operational and acceptance gates are evidenced.
- Distinguish unit tests, HTTP integration, replica-set/cross-tenant tests, browser E2E and live deployment acceptance.
- A green CI run certifies only its commit and covered jobs; it does not certify the whole module or production readiness.
- Reconcile diverged/stale branches selectively. Never force-push over independent work or merge a stacked branch wholesale.
- Preserve MongoDB-native persistence, immutable trusted tenant context, transactional outbox, versioned migrations and the production replica-set boundary.
- Keep MAC privileged infrastructure controls inaccessible to ordinary institutional users. Keep synthetic demo data isolated and never auto-seed production.
- Update the canonical catalog, both parity records and the 16-workstream registers as evidence changes.
- Report only work actually committed, checked, merged or deployed. No production deployment is claimed in this checkpoint.

## Immediate next actions

1. Reconcile LRN-001 PR #1276 against current main and rerun all required exact-head checks.
2. Inspect current mainline COM-002 delivery and selectively port only missing, non-duplicated recipient-policy/UI work from #691.
3. Rebase/reconstruct LIB-002 as an isolated current-main increment; do not inherit the stale ANA-001 stack.
4. Continue row-by-row source/test/evidence reconciliation for all 36 catalogue differences.
5. Align the 16 workstream overview status/evidence fields in both native registers.
6. Continue parallel implementation in the remaining workstreams while shared security, MongoDB and CI foundations are maintained.


## Subsequent verified updates — 27 December 2026

- LRN-001: the old diverged PR #1276 was superseded. The clean current-main PR #1277 merged successfully as commit a567b38956bed744e934722265b65bc097309c07. It adds a tenant-validated active course-offering selector to instructor assignment workflows. This is a bounded LRN-001 increment; broader course workspace, role-specific overview, replica-set and browser acceptance remain outstanding.
- Finance: commit 6142d7b5f200dc024627f8ce7cb21a4b95797c8b adds rejection of proxy-backed payment receipt/settlement objects and rejects unsupported currency code ZZZ. This is input-policy hardening, not completion of payment collection, ledger posting, provider settlement or finance acceptance.
- The current documentation PR #1280 has dependency review and repository governance successful; CodeQL successful; ULMS CI was still in progress at last poll. Do not merge until all required checks finish successfully and the branch is reviewed against current main.
- The old PR #1276 should not be described as still open. Its branch was closed as superseded; the replacement #1277 is merged.

 
## Additional parallel delivery — 27 December 2026, 19:58 UTC+03

### REC-001 — immutable grade-score history
- Development PR #1283 merged backend storage/API as commit `192d4b01b203a26eff56da15f361a9a34dec644e`; PR #1284 merged the gradebook history UI as `b19374a263e54786e8343b41c55ebcd0c2742bf7`.
- Recovered repository PR #436 merged backend storage/API as `dae2243d97e8499dbb7cd16bd77fc0119277aef9`; PR #438 merged the gradebook history UI as `d359292df2c4604af322f218bdd7882c10d979a5`.
- Exact-head CI, CodeQL, dependency review and governance passed for these UI/API increments. The two repositories retain architecture-specific API contracts and migrations; no byte-identical implementation is claimed.
- REC-001 remains In Progress: live replica-set concurrency, institutional role/ABAC mapping, browser accessibility/E2E, and downstream appeals/academic-record integration remain open.

### COM-002 — current-main audience safety
- New development PR #1285 was created directly from current main (`b19374a`) to adapt audience resolution to the repository's `services/api/src/announcements` domain. It resolves only explicit role and individual-user selectors against active trusted-tenant memberships, binds resolution to scheduling/publication transactions, rejects unsupported/empty/foreign/oversized audiences, and keeps recipient IDs out of outbox payloads.
- Exact-head CI, CodeQL, dependency review, governance and API image checks were queued/running at this checkpoint; PR #1285 remains draft and must not merge until all required checks pass and any failures are fixed.
- The older #691/#1169/#1171 stack remains on historical feature branches and was not merged wholesale. Current-main adaptation avoids the older `tenant_notices` versus current `tenant_announcements` architecture mismatch.
- COM-002 remains In Progress. Cohort/department/campus and approved tenant-wide recipient resolution, dispatch-time re-resolution, consent/preferences, delivery retries/receipts, live replica-set/cross-tenant and browser E2E remain open.

No module completion or production deployment is claimed by these increments.

 
## Verified follow-up — 27 December 2026, 20:06 UTC+03

- Development PR #1286 merged as `4faf98e4f1fbfc79e2dcf6569b106e32a01aa3b2` after exact-head ULMS CI (including replica-set HTTP integration tests), TypeScript typecheck/build, CodeQL, dependency review, repository governance and production API image workflows all passed.
- The increment resolves explicit role and individual-user selectors against active tenant memberships, binds resolution to scheduling/publication transactions, fails closed for unsupported/empty/foreign/oversized audiences, and excludes recipient identifiers from outbox payloads.
- Earlier PR #1285 was closed as superseded after its five exact-head workflows passed; its implementation was ported unchanged to #1286, which was based on the latest mainline.
- COM-002 remains In Progress. Cohort/department/campus and approved tenant-wide audience handling, dispatch-time re-resolution, preferences/consent, external delivery retries/receipts, cross-tenant acceptance and browser E2E remain open.
- Recovered repository parity is not claimed: its native `apps/api/src` architecture still lacks the production announcement lifecycle API/service inspected in this pass. Its existing notifications and frontend announcement foundations remain separate.
- The four REC-001 backend/frontend PRs (#1283/#1284 and #436/#438) remain merged in their respective repositories; REC-001 remains In Progress pending full module acceptance.

No module completion or production deployment is claimed.
