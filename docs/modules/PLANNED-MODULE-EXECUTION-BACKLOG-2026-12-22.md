# Planned-module execution backlog — 2026-12-22

**Source:** canonical docs/modules/catalog.md on development main after PR #970 merged.  
**Scope:** all 4 modules remaining Planned on the current mainline after PR #970 merged LIB-005. The MAD-001 proposal branch starts its first health-view slice, leaving 3 Planned on that branch if accepted. LRN-001, MAC-003 and LIB-005 remain active partial modules, not accepted.  
**Mainline status:** 91 modules / 16 workstreams / 87 In progress / 4 Planned / 0 fully accepted / 0 verified complete after PR #970 merged at `b28e95a0f5e02e57dc13c3d0992685e16d244dd7`.

## Complete planned inventory

| Module | Workstream | Dependencies | Delivery focus |
|---|---|---|---|
| MAD-001 — Platform and service health overview | Master Admin Dashboard | OPS-002, OPS-003 | Mainline Planned; active proposal adds live API liveness/readiness checks to the authenticated MAD view, with cluster-wide telemetry and acceptance still open. |
| DEV-002 — API credentials, scopes and quotas | Developer ecosystem | IAM-005, DEV-001 | A trusted-actor tenant/platform policy now validates digest-only credentials, scopes, environment, quota snapshots and optimistic revocation. Complete issuance, durable registry, atomic quotas, authenticated lifecycle APIs, audit/outbox and portal UI. |
| ANA-003 — Secure export and scheduled report delivery | Reporting, search and data insights | ANA-001, COM-003 | Build the complete authenticated UI/API/persistence lifecycle and module-specific acceptance evidence. |
| ANA-004 — Cross-domain search and discovery | Reporting, search and data insights | IAM-004, PLT-001 | Build the complete authenticated UI/API/persistence lifecycle and module-specific acceptance evidence. |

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

1. Keep the four remaining Planned modules visible on mainline: MAD-001, DEV-002, ANA-003 and ANA-004. The active MAD-001 proposal moves only that branch to 88/3.
2. Continue the highest-value dependency-ready work in parallel: MAD-001 against OPS-002/OPS-003 foundations, DEV-002 after IAM-005/DEV-001, and analytics after the relevant metrics, communications and IAM foundations.
3. Continue partial active modules (including LRN-001, MAC-003, LIB-005, finance, records, people and offline) in parallel without duplicating already-merged slices.
4. Each increment should include API, UI, persistence/migration, tests and acceptance documentation where warranted.
5. Update canonical rows and frontend/catalogue mirrors only when actual implementation evidence exists; run exact-head checks in both repositories independently.

