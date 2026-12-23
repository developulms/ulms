# 91-module frontend coverage and catalogue guard — Phase 122

## Scope

Reconciled the full 91-module frontend coverage matrix into the current mainline and restored the canonical module-catalogue contract test from the earlier frontend test-harness work.

## Coverage baseline

- 91 canonical atomic modules across 16 workstreams.
- **Historical Phase 122 snapshot:** 7 modules marked In progress and 84 Planned at that phase.
- **Current catalogue baseline (2026-12-20):** 12 modules marked In progress and 79 Planned, matching `apps/web/src/module-catalog-data.ts`, `apps/web/src/module-catalog.test.mjs`, and `docs/modules/catalog.md`.
- Status labels are roadmap classifications, not completion claims. No module is counted as fully implemented and verified merely because a workspace or route exists.
- The matrix distinguishes navigable workspace foundations, API-backed workflows and unimplemented domain workflows.
- It preserves the approved Student, Faculty, Academic Administration, University Management, Platform Operations, MAC and MAD workspace direction without claiming all underlying modules are operational.

## Catalogue guard

The dependency-free Node tests under the existing web test script verify:

- Exactly 91 unique atomic module IDs with the canonical ID format.
- The current 12 In progress / 79 Planned status split.
- All module dependencies resolve, with no duplicate or self-dependencies.
- Every module has a non-empty workstream, name and acceptance criterion, and exactly 16 workstreams are represented.

## No-omission rule

The matrix is a traceability inventory, not evidence that every workflow exists. A module only advances when its user journeys, tenant-scoped APIs, authorization, audit, failure states, tests and documentation are implemented and verified. Historical phase counts must remain labelled as historical and must never be presented as the current baseline.

## Verification

Require exact-head typecheck, production/PWA build, full test suite, CodeQL, dependency review and repository governance.


## Status reconciliation note — 2026-12-22

The 7 In progress / 84 Planned and 12 In progress / 79 Planned values above are preserved as historical Phase 122 and 2026-12-20 snapshots. They are not current. The current row-level catalogue baseline is 91 modules / 73 In progress / 18 Planned / 0 fully implemented and verified; see docs/modules/catalog.md and the 2026-12-22 global ecosystem audit.


## Current catalogue correction — 2026-12-23

The 2026-12-22 note above is a dated snapshot and is superseded by the current canonical mainline catalogue. The verified current counts are **91 In progress / 0 Planned / 0 fully implemented and verified**. The module catalogue guard in `apps/web/src/module-catalog.test.mjs` now asserts 91 unique module IDs, 16 workstreams, resolved acyclic dependencies, complete acceptance text, and the 91/0 status split. This status is a roadmap classification, not a claim of complete operational UI/API workflows.

The frontend coverage matrix and traceability matrix remain route/workspace inventories. Every module must still be assessed for its dedicated user journeys, authenticated API connectivity, authorization, tenant isolation, persisted lifecycle, audit/outbox, accessibility, automated tests and live acceptance. The PPL-001 student profile workspace is present as a partial vertical slice; PR #1030's email-validation hardening improves the API security boundary but does not add a new frontend capability or complete PPL-001.
