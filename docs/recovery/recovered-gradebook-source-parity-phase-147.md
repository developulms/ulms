# Recovered repository source findings and Gradebook parity — Phase 147

**Research date:** 2026-12-12  
**Current integration target:** `developulms/ulms`, `main` at `45612c268d146d49307ee7ee144e9e961e1d8a50`  
**Recovered source:** `helloinnovators4/ulms`, public `HEAD` inspected on 2026-12-12  
**Disposition:** source and requirements inventory updated; no claim that recovered-only workflows are already ported.

## 1. Verified repository-tree comparison

A recursive GitHub Git-tree comparison returned complete, non-truncated trees:

| Evidence | Recovered `helloinnovators4/ulms` | Current `developulms/ulms` main |
|---|---:|---:|
| Total tree entries | 392 | 445 |
| Frontend `apps/web/` entries | 37 | 126 |
| Backend `apps/api/` / `services/api/` entries | 157 | 182 |
| Documentation `DOCS/` / `docs/` entries | 178 | 102 |
| Infra entries | 0 | 3 |
| Test-root entries | 0 | 1 |

These are path counts, not feature-completion counts. The recovered repository has a larger historical numbered specification/phase archive, while the current repository has a larger, more modular frontend and a more explicit current backend/service layout. The recovered source tree uses `apps/api` and uppercase `DOCS/`; the current integration target uses `services/api` and lowercase `docs/`.

## 2. Important newly verified recovered capabilities

The recovered repository contains a continuous Gradebook/results delivery series from Phase 43 through Phase 88, plus Phase 89 MongoDB driver security remediation. These phase documents describe merged implementation work in the recovered repository, with individual historical PR/CI evidence. Their historical “implemented foundation” status is not a statement of current-repository parity or production acceptance.

### Gradebook and results series

| Recovered phase | Capability | Current integration disposition |
|---|---|---|
| 43–47 | Assessment foundation, Gradebook UI, trusted roster, submit/moderate/publish lifecycle and moderation UI | Current repository has its own assessment, trusted roster, submission and independent moderation/reopen slices; map each invariant and test, do not overwrite current implementation. |
| 48–49 | Weighted course result calculation API and workspace UI | Missing from current controller/workspace at the inspected main SHA; port through current service and tenant boundaries. |
| 50–52 | Versioned institutional grading scheme registry, UI, activation/retirement lifecycle | Recovered scheme is course-offering-bound. The current PR #297 proposal was global by tenant/code and is not equivalent; do not merge that divergent model. Reconcile to course-offering scope. |
| 53 | Active scheme result mapping | Missing from current API/UI; percentage-only output must remain valid when no scheme is active. Never invent a default scale. |
| 54–55 | Immutable result snapshots and snapshot-history UI | Missing from current API/UI; port append-only snapshots, source provenance and integrity verification. |
| 56–58 | Trusted student identity projection and immutable student provenance in result snapshots | Current repository has a separate authorized identity projection for Gradebook roster. Preserve its trust boundary and adapt snapshot provenance; do not expose internal resource IDs as student identity. |
| 59–62 | Student academic result history, workspace UI, cursor pagination and snapshot-history pagination | Missing from current result APIs/UI; port bounded cursor pagination, duplicate/stale response defenses and tenant-switch clearing. |
| 63–67 | Institutional release/supersede/revoke governance, hash-chained release ledger, release-history pagination and institutional release workspace | Missing from current Gradebook APIs/UI; port as a distinct governance workflow. Assessment publication is not official institutional result release. |
| 68–73 | Student released-result read model, tenant-scoped identity binding, student workspace, authorization hardening and identity lifecycle/proofing policy | Current main has a student released-results workspace foundation but no Gradebook released-results endpoints at the inspected controller; adapt only after verifying identity-binding and student-self-service authorization contracts. |
| 74–78 | Assessment submission/score serialization, transactional audit coupling, rollback and real replica-set acceptance | Current repository has its own submission, score write guard and transactional outbox foundation; compare concurrency and rollback acceptance rather than duplicate APIs. |
| 79–85 | Three-node replica-set election, transaction retry, stepdown, unknown commit, connection loss and post-commit acknowledgement loss | Historical recovered tests/phase documents are requirements for current CI topology, not proof the current CI exercises these failure modes. |
| 86–88 | Session-bound enrollment eligibility, enrollment lifecycle coordination and assessment lifecycle audit atomicity | Map to current enrollment/resource-registry lifecycle; preserve session-bound reads and atomic event/audit semantics. |
| 89 | MongoDB driver SRV validation/security remediation | Compare with current MongoDB driver/configuration boundary; do not copy old connection configuration or secret assumptions blindly. |

### Recovered source files inspected

- [Recovered Gradebook workspace](https://github.com/helloinnovators4/ulms/blob/HEAD/apps/web/src/GradebookWorkspace.tsx) — approximately 79.9 KB; includes assessment, roster, score, moderation, weighted-result, scheme, snapshot and release-oriented UI paths. Its UI/API client and styling conventions are from the recovered application and must be adapted to current session, tenant and component contracts.
- [Recovered student released-results workspace](https://github.com/helloinnovators4/ulms/blob/HEAD/apps/web/src/StudentReleasedResultsWorkspace.tsx) — released snapshot history, search/sort, pagination, CSV export and summary presentation.
- [Recovered API Gradebook service](https://github.com/helloinnovators4/ulms/blob/HEAD/apps/api/src/academic/gradebook.service.ts) and [controller](https://github.com/helloinnovators4/ulms/blob/HEAD/apps/api/src/academic/gradebook.controller.ts) — domain invariants and endpoint contracts; the persistence/tenant/auth abstractions differ from current API and must not be copied wholesale.
- [Recovered Phase 48 weighted results](https://github.com/helloinnovators4/ulms/blob/HEAD/DOCS/ULMS-Phase-48-Weighted-Course-Results.md)
- [Recovered Phase 50 grading scheme registry](https://github.com/helloinnovators4/ulms/blob/HEAD/DOCS/ULMS-Phase-50-Versioned-Institutional-Grading-Scheme-Registry.md)
- [Recovered Phase 53 result mapping](https://github.com/helloinnovators4/ulms/blob/HEAD/DOCS/ULMS-Phase-53-Active-Grading-Scheme-Result-Mapping.md)
- [Recovered Phase 54 immutable snapshots](https://github.com/helloinnovators4/ulms/blob/HEAD/DOCS/ULMS-Phase-54-Immutable-Academic-Course-Result-Snapshots.md)
- [Recovered Phase 63 institutional release governance](https://github.com/helloinnovators4/ulms/blob/HEAD/DOCS/ULMS-Phase-63-Institutional-Course-Result-Release-Governance.md)

## 3. Current repository API/UI parity check

At the inspected current `main` SHA, the Gradebook controller exposes 12 route declarations covering offering list, trusted roster and identity projections, assessment list/create/open, score entries, submission, moderation, reopening and moderation history. It does **not** expose weighted course results, grading schemes, result snapshots, snapshot history, institutional release, release history or student academic/released-result history.

The current `GradebookWorkspace.tsx` includes assessment register, trusted roster/identity projection, score entry, submission, independent moderation, reopening and moderation history. It does not yet include the recovered weighted-result, result-snapshot, result-release or student-history workflows.

The current `StudentReleasedResultsWorkspace.tsx` has a robust frontend contract foundation for pagination, search/sort, CSV export and summary. That screen alone does not establish a working end-to-end student result service; the current Gradebook controller has no matching released-result read endpoint at the inspected SHA.

The current `docs/reconciliation/recovered-gradebook-parity-audit.md` and `docs/reconciliation/recovered-frontend-inventory-audit.md` remain useful baselines. This phase adds the specific phase-series and tree-count evidence above.

## 4. Critical architecture incompatibility

Recovered `apps/api` imports the former `MongoDatabaseService`, `TenantDocument`, `TenantRequestContext` and `AuditEventService` abstractions. Current `services/api` uses `MongoService`, `TenantContextService`, `TenantMongoCollectionFactory` / `TenantMongoCollection`, current authorization modules and transactional outbox patterns.

Safe port requirements:
1. Rebuild all persistence operations through current tenant-scoped collection wrappers; never use raw MongoDB collections from domain services.
2. Derive tenant identity from trusted request context, not client-supplied tenant identifiers.
3. Preserve course-offering scope for assessment and grading-scheme configuration.
4. Keep result calculation deterministic and reject missing/extra scores, roster drift, invalid weights and incomplete published assessments.
5. Keep grading scheme versions immutable, institution-defined and scoped to the applicable course offering/academic period. No global or default scale may be silently substituted.
6. Persist result snapshots append-only with exact source inputs, scheme version, actor/time, source hash and integrity verification.
7. Model institutional RELEASE/SUPERSEDE/REVOKE as a separate append-only governance ledger with idempotency, reasons, actor/membership provenance and verified chain integrity.
8. Keep student identity projection separately authorized; student-facing read APIs must resolve the authenticated student's verified institutional binding and never trust an arbitrary enrollment ID from the browser.
9. Couple business writes with required audit/outbox evidence in the same transaction.
10. Port historical tests as acceptance requirements and execute them against current code; a historical merged PR is not current CI evidence.

## 5. Immediate port order

1. **Close the model divergence:** do not merge PR #297 as written. Its tenant-global scheme-code model does not match the recovered course-offering-bound scheme contract.
2. **Weighted course results:** implement deterministic API calculation and Gradebook results UI using only approved/published assessment entries and trusted active roster; enforce exact 100% published weight coverage.
3. **Course-offering-bound scheme registry and lifecycle:** create immutable versions, activate/retire with optimistic concurrency and current migration/outbox architecture; connect current Grading tab.
4. **Immutable result snapshots and history:** append-only snapshot creation, source-hash verification, bounded cursor history and UI.
5. **Institutional result release:** separate release/supersede/revoke ledger and state projection, idempotency and history UI.
6. **Student result history/self-service:** verified student binding, scoped read model, cursor pagination, tenant-change/stale-request handling, privacy and export.
7. **Resilience acceptance:** port replica-set concurrency, rollback, primary-stepdown and ambiguous-commit tests into current CI.
8. **Module status:** change the 91-module catalogue only when the complete module acceptance criteria—not merely one UI or API route—are met.

## 6. Open-source acceleration rule

Use upstream code selectively where its license and architecture fit. Prefer small MIT/Apache-2.0/BSD libraries for headless tables, forms, validation, virtualization and async server-state. Audit the exact package version, transitive licenses, maintenance, React compatibility, accessibility and tenant/session cache behavior before adding dependencies. Do not copy a whole LMS or its backend framework into ULMS. Preserve attribution and license notices for any source-code reuse. The source register in `docs/research/open-source-source-register.md` is the canonical review ledger.

## 7. Completion statement

This research has verified that substantial recovered Gradebook/result capabilities and historical specifications exist and are not yet represented in the current Gradebook controller/workspace. It has not yet ported them. The 91-module catalogue remains authoritative; no module status is changed by this inventory.
