# Planned-module execution backlog — 2026-12-22

**Source:** canonical docs/modules/catalog.md on development main after PR #951 merged.  
**Scope:** all 11 modules currently marked Planned on this branch.  
**Mainline status:** mainline records 79 In progress / 12 Planned after PR #952; this branch proposes 80/11 after OFF-003 begins.

## Complete planned inventory

| Module | Workstream | Dependencies | Delivery focus |
|---|---|---|---|
| LRN-001 — Course learning workspace | Learning operations | ACA-005, IAM-003 | Build the complete authenticated UI/API/persistence lifecycle and module-specific acceptance evidence. |
| FIN-006 — Refunds and financial adjustments | Finance and payments | FIN-002, FIN-003 | Build the complete authenticated UI/API/persistence lifecycle and module-specific acceptance evidence. |
| LIB-003 — Circulation and loan management | Library services | LIB-001, PPL-001 | Build the complete authenticated UI/API/persistence lifecycle and module-specific acceptance evidence. |
| LIB-004 — Reservations and holds | Library services | LIB-001, LIB-003 | Build the complete authenticated UI/API/persistence lifecycle and module-specific acceptance evidence. |
| LIB-005 — Library fines and charges | Library services | LIB-003, FIN-002 | Build the complete authenticated UI/API/persistence lifecycle and module-specific acceptance evidence. |
| MAC-001 — Tenant administration console | Master Admin Console | PLT-002, IAM-005 | Build the complete authenticated UI/API/persistence lifecycle and module-specific acceptance evidence. |
| MAC-003 — Security policy administration | Master Admin Console | IAM-003, IAM-004, IAM-005 | Build the complete authenticated UI/API/persistence lifecycle and module-specific acceptance evidence. |
| MAD-001 — Platform and service health overview | Master Admin Dashboard | OPS-002, OPS-003 | Build the complete authenticated UI/API/persistence lifecycle and module-specific acceptance evidence. |
| DEV-002 — API credentials, scopes and quotas | Developer ecosystem | IAM-005, DEV-001 | Build the complete authenticated UI/API/persistence lifecycle and module-specific acceptance evidence. |
| ANA-003 — Secure export and scheduled report delivery | Reporting, search and data insights | ANA-001, COM-003 | Build the complete authenticated UI/API/persistence lifecycle and module-specific acceptance evidence. |
| ANA-004 — Cross-domain search and discovery | Reporting, search and data insights | IAM-004, PLT-001 | Build the complete authenticated UI/API/persistence lifecycle and module-specific acceptance evidence. |

## Parallel delivery lanes

1. **Learning and records:** finish the active assignment, Gradebook and result publication increments; prioritize LRN-001 and remaining transcript/records dependencies after prerequisites. Keep assignment, Gradebook, moderation, result release and transcript issuance as separate audited workflows.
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

1. Finish OFF-003's IndexedDB queue, device-key protection, Service Worker replay, server inbox/outbox and conflict UI before calling offline synchronization operational.
2. Continue the 11 remaining Planned modules in dependency-ready lanes without pausing active API, frontend, security and data foundations.
3. Prioritize MAC-001 tenant administration and MAC-003 security policy administration on top of tenant lifecycle and IAM foundations; keep MAC control-plane writes independently approved and audited.
4. Prioritize LRN-001 course learning workspace after ACA-005/IAM-003 contract readiness; connect it to existing assignments, Gradebook and result workflows without merging their module boundaries.
5. Build LIB-003 circulation first, then LIB-004 reservations and LIB-005 fines; keep physical inventory, licensing and finance postings distinct.
6. Build FIN-006 refunds/adjustments only after FIN-002 ledger and FIN-003 provider settlement paths have durable transactional idempotency.
7. Deliver MAD-001 health overview, DEV-002 API credentials/quotas and ANA-003/ANA-004 analytics/search after their operational, IAM, row-level authorization and data-lineage dependencies are accepted.
8. For each module, synchronize the API contract, responsive frontend workspace, migration/indexes, audit/outbox, failure handling, tests and acceptance record. Do not mark accepted based on route presence or policy helpers alone.
