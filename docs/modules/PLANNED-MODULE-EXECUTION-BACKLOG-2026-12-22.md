# Planned-module execution backlog — 2026-12-22

**Source:** canonical docs/modules/catalog.md on development main after PR #964 merged.  
**Scope:** all 6 modules remaining Planned on the current mainline after LRN-001 moves into active work on the proposal branch.  
**Mainline status:** mainline records 84 In progress / 7 Planned after PR #964; this branch proposes 85/6 after the LRN-001 course-space slice.

## Complete planned inventory

| Module | Workstream | Dependencies | Delivery focus |
|---|---|---|---|
| LIB-005 — Library fines and charges | Library services | LIB-003, FIN-002 | Build the complete authenticated UI/API/persistence lifecycle and module-specific acceptance evidence. |
| MAC-003 — Security policy administration | Master Admin Console | IAM-003, IAM-004, IAM-005 | Build the complete authenticated UI/API/persistence lifecycle and module-specific acceptance evidence. |
| MAD-001 — Platform and service health overview | Master Admin Dashboard | OPS-002, OPS-003 | Build the complete authenticated UI/API/persistence lifecycle and module-specific acceptance evidence. |
| DEV-002 — API credentials, scopes and quotas | Developer ecosystem | IAM-005, DEV-001 | Build the complete authenticated UI/API/persistence lifecycle and module-specific acceptance evidence. |
| ANA-003 — Secure export and scheduled report delivery | Reporting, search and data insights | ANA-001, COM-003 | Build the complete authenticated UI/API/persistence lifecycle and module-specific acceptance evidence. |
| ANA-004 — Cross-domain search and discovery | Reporting, search and data insights | IAM-004, PLT-001 | Build the complete authenticated UI/API/persistence lifecycle and module-specific acceptance evidence. |

## Parallel delivery lanes

1. **Learning and records:** finish the active assignment, Gradebook and result publication increments; continue LRN-001 course-space API/UI integration on the active proposal branch and complete remaining transcript/records dependencies after prerequisites. Keep assignment, Gradebook, moderation, result release and transcript issuance as separate audited workflows.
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

1. Reconcile PR #936 and PR #937 against the consolidated PR #939; do not merge overlapping branches independently.
2. Keep existing module streams moving while starting the highest-value independent planned work in dependency-ready lanes.
3. Select one module per dependency-ready lane; each implementation increment should include API, UI, migration, tests and acceptance documentation where warranted.
4. Update canonical rows and frontend/catalogue mirrors only when actual implementation evidence exists.
5. Run exact-head checks in both repositories independently and retain companion-repository architecture-specific evidence.

