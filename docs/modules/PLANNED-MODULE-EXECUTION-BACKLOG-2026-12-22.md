# Planned-module execution backlog — 2026-12-22

**Source:** canonical docs/modules/catalog.md on development main after PR #982 merged.  
**Scope:** all 2 modules remaining Planned on the current mainline after PR #982 merged the partial DEV-002 credential policy foundation. LRN-001, MAC-003, LIB-005, MAD-001 and DEV-002 remain partial modules, not accepted.  
**Mainline status:** 91 modules / 16 workstreams / 89 In progress / 2 Planned / 0 fully accepted / 0 verified complete after PR #982 merged at `e079f0e6d9a6dc845cc19642a70efc1c9d47e43e`.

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

## Cross-lane sequencing constraints

- Define and version API contracts before implementing UI/API consumers; do not let screens invent domain data contracts.
- Reuse trusted tenant context, permission checks, MongoDB repositories, migration runner, transactional audit/outbox and idempotency primitives.
- Keep high-risk state changes server-authoritative and auditable. Client state is never settlement, approval, grade-release or identity proof.
- Use replica-set integration tests for transaction, rollback, concurrency, duplicate/replay and cross-tenant cases. Add browser E2E and WCAG 2.2 tests for real operator/learner workflows.
- Do not use last-write-wins for grades, transcripts, financial ledgers, identity or institutional approvals.
- Do not mark modules accepted based on route presence, policy helpers, mocked fixtures, unit tests alone or green CI outside the exact relevant commit.

## Immediate execution order

1. Keep the three remaining Planned modules visible on mainline: DEV-002, ANA-003 and ANA-004. This proposal branch moves DEV-002 to In progress (89/2); mainline remains 88/3 until merge. MAD-001 is In progress on mainline through PR #976; continue cluster-wide telemetry, worker/provider health, durable alert history and acceptance work.
2. Continue the highest-value dependency-ready work in parallel: DEV-002 after IAM-005/DEV-001, and ANA-003/ANA-004 after the relevant metrics, communications and IAM foundations; advance MAD-001 alongside OPS-002/OPS-003.
3. Continue partial active modules (including LRN-001, MAC-003, LIB-005, finance, records, people and offline) in parallel without duplicating already-merged slices.
4. Each increment should include API, UI, persistence/migration, tests and acceptance documentation where warranted.
5. Update canonical rows and frontend/catalogue mirrors only when actual implementation evidence exists; run exact-head checks in both repositories independently.



## Active partial module follow-through — DEV-002 (merged PR #982)

DEV-002 is no longer Planned on mainline, but it is not complete. Continue the module through secure secret generation and one-time delivery, KMS/secret-manager integration, durable registry and migrations, IAM-005 grant/approval evidence, atomic distributed quota reservation, gateway middleware, rotation/cache invalidation, usage analytics, transactional audit/outbox, developer portal UI and replica-set/browser acceptance.
