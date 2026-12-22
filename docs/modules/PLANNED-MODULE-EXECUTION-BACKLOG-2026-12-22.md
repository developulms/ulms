# Planned-module execution backlog — 2026-12-22

**Source:** canonical docs/modules/catalog.md  
**Scope:** all 25 modules currently marked Planned  
**Rule:** this is a sequencing aid, not a status promotion. A module remains Planned until implementation work actually begins and is reflected consistently in the catalogue, frontend traceability, acceptance notes and tests.

## Complete planned inventory

| Module | Workstream | Dependencies | Delivery focus |
|---|---|---|---|
| LRN-001 — Course learning workspace | Learning operations | ACA-005, IAM-003 | Build the complete authenticated UI/API/persistence lifecycle and module-specific acceptance evidence. |
| LRN-004 — Assignment creation and submission | Learning operations | LRN-001, LRN-002 | Build the complete authenticated UI/API/persistence lifecycle and module-specific acceptance evidence. |
| LRN-006 — Learning gradebook | Learning operations | LRN-004, LRN-005 | Build the complete authenticated UI/API/persistence lifecycle and module-specific acceptance evidence. |
| REC-001 — Grade entry | Grades and academic records | LRN-006, IAM-003 | Build the complete authenticated UI/API/persistence lifecycle and module-specific acceptance evidence. |
| REC-002 — Grade review and approval | Grades and academic records | REC-001, IAM-004 | Build the complete authenticated UI/API/persistence lifecycle and module-specific acceptance evidence. |
| REC-003 — Results publication | Grades and academic records | REC-002 | Build the complete authenticated UI/API/persistence lifecycle and module-specific acceptance evidence. |
| REC-005 — Academic transcript management | Grades and academic records | REC-004 | Build the complete authenticated UI/API/persistence lifecycle and module-specific acceptance evidence. |
| PPL-004 — Staff assignments and availability | Student, staff and faculty | PPL-002 | Build the complete authenticated UI/API/persistence lifecycle and module-specific acceptance evidence. |
| PPL-005 — People documents and credentials | Student, staff and faculty | PPL-001, PPL-002 | Build the complete authenticated UI/API/persistence lifecycle and module-specific acceptance evidence. |
| FIN-001 — Fee structure and pricing rules | Finance and payments | ACA-003, PLT-006 | Build the complete authenticated UI/API/persistence lifecycle and module-specific acceptance evidence. |
| FIN-002 — Student billing and account ledger | Finance and payments | FIN-001, PPL-001 | Build the complete authenticated UI/API/persistence lifecycle and module-specific acceptance evidence. |
| FIN-003 — Payment processing | Finance and payments | FIN-002, INT-001, INT-004 | Build the complete authenticated UI/API/persistence lifecycle and module-specific acceptance evidence. |
| FIN-006 — Refunds and financial adjustments | Finance and payments | FIN-002, FIN-003 | Build the complete authenticated UI/API/persistence lifecycle and module-specific acceptance evidence. |
| LIB-002 — Digital library resources | Library services | LIB-001, IAM-003 | Build the complete authenticated UI/API/persistence lifecycle and module-specific acceptance evidence. |
| LIB-003 — Circulation and loan management | Library services | LIB-001, PPL-001 | Build the complete authenticated UI/API/persistence lifecycle and module-specific acceptance evidence. |
| LIB-004 — Reservations and holds | Library services | LIB-001, LIB-003 | Build the complete authenticated UI/API/persistence lifecycle and module-specific acceptance evidence. |
| LIB-005 — Library fines and charges | Library services | LIB-003, FIN-002 | Build the complete authenticated UI/API/persistence lifecycle and module-specific acceptance evidence. |
| COM-001 — Notice and announcement publishing | Communication and notices | IAM-003 | Build the complete authenticated UI/API/persistence lifecycle and module-specific acceptance evidence. |
| MAC-001 — Tenant administration console | Master Admin Console | PLT-002, IAM-005 | Build the complete authenticated UI/API/persistence lifecycle and module-specific acceptance evidence. |
| MAC-003 — Security policy administration | Master Admin Console | IAM-003, IAM-004, IAM-005 | Build the complete authenticated UI/API/persistence lifecycle and module-specific acceptance evidence. |
| MAD-001 — Platform and service health overview | Master Admin Dashboard | OPS-002, OPS-003 | Build the complete authenticated UI/API/persistence lifecycle and module-specific acceptance evidence. |
| DEV-002 — API credentials, scopes and quotas | Developer ecosystem | IAM-005, DEV-001 | Build the complete authenticated UI/API/persistence lifecycle and module-specific acceptance evidence. |
| OFF-003 — Durable offline synchronization engine | Offline and device capabilities | OFF-002, INT-003 | Build the complete authenticated UI/API/persistence lifecycle and module-specific acceptance evidence. |
| ANA-003 — Secure export and scheduled report delivery | Reporting, search and data insights | ANA-001, COM-003 | Build the complete authenticated UI/API/persistence lifecycle and module-specific acceptance evidence. |
| ANA-004 — Cross-domain search and discovery | Reporting, search and data insights | IAM-004, PLT-001 | Build the complete authenticated UI/API/persistence lifecycle and module-specific acceptance evidence. |

## Parallel delivery lanes

1. **Learning and records:** LRN-001 → LRN-004 → LRN-006 → REC-001 → REC-002 → REC-003 → REC-005. Keep assignment, Gradebook, grade moderation, result release and transcript issuance as separate audited workflows. Do not expose a transcript as official until the underlying result record is authoritative and released.
2. **Finance:** FIN-001 → FIN-002 → FIN-003 → FIN-006, with FIN-004/FIN-007 settlement and reconciliation dependencies. Model money as integer minor units with explicit ISO currency, immutable ledger entries, idempotent provider events and independent approval for adjustments/refunds.
3. **People and library:** PPL-004/PPL-005 follow staff/student identity and ownership foundations; LIB-002 through LIB-005 follow LIB-001 catalog/holdings. Keep digital licensing separate from physical circulation and protect personal documents with purpose/retention/access rules.
4. **Communications:** COM-001/COM-002 must integrate with existing COM-003 delivery orchestration and COM-004 templates; COM-005 preference and consent controls must gate every channel. Avoid duplicate announcement policy branches.
5. **Platform governance:** MAC-001/MAC-003 and MAD-001/MAD-005 depend on IAM-005 and OPS telemetry foundations. Separate control-plane commands from dashboard read models; require independent approval and metadata-only audit.
6. **Developer and offline:** DEV-002 follows DEV-001 contract foundations; OFF-003 follows OFF-002 cache foundations, and OFF-004 conflict handling must precede safe replay for sensitive workflows. OFF-005 device trust must not be bypassed by local offline state.
7. **Analytics:** ANA-003/ANA-004 build on governed metric definitions and bounded export policy; require row-level authorization, cohort suppression, query budgets, lineage and controlled file download.

## Cross-lane sequencing constraints

- Do not let a UI workspace invent a data contract. Define and version the API contract first, then implement the API and UI against the same schema.
- Reuse shared trusted tenant context, permission checks, MongoDB repositories, migration runner, transactional audit/outbox and idempotency primitives. Do not create module-local security shortcuts.
- Keep high-risk state changes server-authoritative and auditable. Client state is never settlement, approval, grade-release or identity proof.
- Use replica-set integration tests for transaction, rollback, concurrency, duplicate/replay and cross-tenant cases. Add browser E2E and WCAG 2.2 tests for real operator/learner workflows.
- Do not use last-write-wins for grades, transcripts, financial ledgers, identity or institutional approvals.
- Do not mark modules accepted based on route presence, policy helpers, mocked fixtures, unit tests alone or green CI outside the exact relevant commit.

## Immediate execution order

1. Reconcile active PRs before opening competing branches. In particular, PR #936 and PR #937 both change COM-001 policy/catalogue/research paths and must produce one canonical implementation.
2. Keep the existing active module streams moving while starting the highest-value independent planned work in the lanes above.
3. Select one module at a time per dependency-ready lane; create a focused implementation branch with API, UI, migration, tests and acceptance documentation where the module warrants them.
4. Update the canonical row and both frontend/catalogue mirrors only when actual implementation evidence exists.
5. Run exact-head checks in both repositories independently and retain the companion repository's architecture-specific evidence.

