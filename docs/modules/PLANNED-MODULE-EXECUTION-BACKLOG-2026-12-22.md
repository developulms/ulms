# Planned-module execution backlog — 2026-12-22

**Source:** canonical docs/modules/catalog.md on development main after PR #989 merged.  
**Scope:** the 2 modules remaining Planned on mainline after PR #982 merged DEV-002, PR #989 merged the MAD-001 aggregate health policy and PR #986 hardened DEV-002. ANA-003 and ANA-004 remain Planned on mainline; open PR #993 proposes the ANA-004 policy slice and stacked PR #996 proposes the ANA-003 export policy slice (neither is merged). LRN-001, MAC-003, LIB-005, MAD-001 and DEV-002 remain partial modules, not accepted.  
**Mainline status:** 91 modules / 16 workstreams / 89 In progress / 2 Planned / 0 fully accepted / 0 verified complete after PR #989 merged at `0a9b7c33962aa29c273af46eed070fa94a8db0db`.

## Complete planned inventory

| Module | Workstream | Dependencies | Delivery focus |
|---|---|---|---|

| [ANA-003 — Secure export and scheduled report delivery](ANA-003-secure-export-and-scheduled-report-delivery.md) | Reporting, search and data insights | ANA-001, COM-003 | Implement authorization-at-execution, tenant-bound recipients, encrypted bounded artifacts, idempotent scheduling, retention/deletion and audit/outbox. |
| [ANA-004 — Cross-domain search and discovery](ANA-004-cross-domain-search-and-discovery.md) | Reporting, search and data insights | IAM-004, PLT-001 | Implement permission-aware tenant pre-filtering, safe index projections, revocation/deletion tombstones, bounded queries and cross-tenant acceptance. |

## Parallel delivery lanes

1. **Learning and records:** finish the active assignment, Gradebook and result publication increments; continue the remaining LRN-001 content, authoring, resource, activity and instructor workflows against the merged PR #967 course-space foundation and complete remaining transcript/records dependencies after prerequisites. Keep assignment, Gradebook, moderation, result release and transcript issuance as separate audited workflows.
2. **Finance:** fee schedule, student ledger, payments, settlement, receipts and refunds form a governed chain. Use integer minor units with explicit ISO currency, immutable ledger entries, idempotent provider events and independent approval for adjustments/refunds.
3. **People and library:** staff/student identity and ownership foundations precede profile/document workflows; digital licensing remains separate from physical circulation and holdings.
4. **Communications:** announcement publishing must integrate with existing audience, template and delivery policy; communication preferences and consent gate each channel.
5. **Platform governance:** MAC and MAD depend on IAM and OPS foundations. Separate control-plane commands from dashboard read models; require independent approval and metadata-only audit.
6. **Developer and offline:** API contract precedes developer gateway and SDK delivery; offline conflict handling and device trust must precede safe replay for sensitive workflows.
7. **Analytics:** governed metric definitions precede query execution, dashboards and exports; require row-level authorization, cohort suppression, query budgets, lineage and controlled downloads.

## Parallel analytics proposals\n\n- **ANA-004 / PR #993:** query and index policy foundation only; search backend, durable indexing, IAM-004 adapter, API/UI, hydration and operational acceptance remain open.\n- **ANA-003 / stacked PR #996:** export request/approval/reauthorization policy foundation only; job persistence, transactional outbox, worker, encrypted artifacts, COM-003 delivery, API/UI and operational acceptance remain open.\n- Mainline remains 89/2 until each PR is independently reviewed and merged. The stacked #994 PR targets the ANA-004 branch; merge #993 first, then retarget/rebase #994 to main and rerun all exact-head checks.\n\n## Cross-lane sequencing constraints

- Define and version API contracts before implementing UI/API consumers; do not let screens invent domain data contracts.
- Reuse trusted tenant context, permission checks, MongoDB repositories, migration runner, transactional audit/outbox and idempotency primitives.
- Keep high-risk state changes server-authoritative and auditable. Client state is never settlement, approval, grade-release or identity proof.
- Use replica-set integration tests for transaction, rollback, concurrency, duplicate/replay and cross-tenant cases. Add browser E2E and WCAG 2.2 tests for real operator/learner workflows.
- Do not use last-write-wins for grades, transcripts, financial ledgers, identity or institutional approvals.
- Do not mark modules accepted based on route presence, policy helpers, mocked fixtures, unit tests alone or green CI outside the exact relevant commit.

## Immediate execution order

1. Mainline retains two Planned modules: ANA-003 and ANA-004. DEV-002 is In progress after PR #982/#986, and MAD-001 is In progress after PR #976/#989. Continue durable credential lifecycle and cluster-wide telemetry, worker/provider health, historical SLI/SLO and incident workflows.
2. Continue partial-module completion across DEV-002 and MAD-001 while reviewing the stacked ANA-004 (PR #993) and ANA-003 (PR #996) policy proposals. After #993 merges, retarget/rebase #994 onto main; continue their backend, outbox, service, UI and acceptance work in parallel.
3. Continue partial active modules (including LRN-001, MAC-003, LIB-005, finance, records, people and offline) in parallel without duplicating already-merged slices.
4. Each increment should include API, UI, persistence/migration, tests and acceptance documentation where warranted.
5. Update canonical rows and frontend/catalogue mirrors only when actual implementation evidence exists; run exact-head checks in both repositories independently.

