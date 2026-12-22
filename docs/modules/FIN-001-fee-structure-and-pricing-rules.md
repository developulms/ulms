# FIN-001 — Fee structure and pricing rules

**Module ID:** FIN-001  
**Workstream:** Finance and payments  
**Current catalogue status:** In progress — deterministic policy and lifecycle foundation implemented; authenticated persistence and complete workflow remain outstanding  
**Dependencies:** ACA-003 (programme/curriculum), PLT-006 (regional settings)  
**Document status:** implementation and acceptance specification; see `services/api/src/finance/fee-schedule-policy.ts` and `services/api/test/fee-schedule-policy.test.cjs` for the first policy increment.

## Purpose

Provide a governed, tenant-scoped fee schedule and pricing-rule capability for universities to define what a student owes, for which academic period and programme, under which effective-dated conditions. Fee schedules must be explainable, versioned and reproducible so that later billing (FIN-002), payments (FIN-003), receipts (FIN-004), scholarships/waivers (FIN-005) and refunds/adjustments (FIN-006) can rely on a stable pricing decision.

## Scope

- Define fee categories and charge codes owned by an institution/tenant.
- Create draft fee schedules scoped to programme, curriculum/version, cohort, campus, study mode, academic term/year and student category where applicable.
- Support fixed charges and bounded rule-based components with explicit currency and integer minor-unit amounts.
- Support effective-from/effective-until dates, schedule versioning, draft review, independent approval, publication, supersession and retirement.
- Resolve the applicable schedule deterministically for a student/programme/term context and return an explainable breakdown with source schedule/version and rule identifiers.
- Support institution-defined exemptions/waiver eligibility references without silently applying awards; actual award decisions belong to FIN-005.
- Provide registrar/finance workspaces for schedule authoring, review, comparison, publication history and read-only price previews.

## Implemented foundation (2026-12-22)\n\n- Strict tenant, programme, cohort and term identifiers.\n- three-letter uppercase currency code (ISO 4217 membership must be resolved through PLT-006 regional settings) and calendar-valid effective dates.\n- Immutable fee lines with unique codes, bounded descriptions and due offsets.\n- Integer minor-unit amounts, overflow-safe totals and explicit refundability.\n- Draft → published → retired lifecycle with optimistic versions and independent publication.\n- Focused negative and lifecycle regression tests.\n\nThis increment does not yet resolve references against tenant repositories, persist schedules, prevent overlapping active schedules under concurrency, expose APIs, write audit/outbox records or provide the Finance workspace.\n\n## Explicit non-goals

- No payment collection, provider callbacks or settlement (FIN-003/INT-002/INT-004).
- No student account ledger or balance posting (FIN-002).
- No receipt issuance (FIN-004).
- No scholarship/waiver decision or application of an award (FIN-005).
- No refund or adjustment execution (FIN-006).
- No client-side calculation as an authoritative amount due.
- No retroactive mutation of a published schedule or historical billed amount.

## Core invariants

1. Every schedule and charge is tenant-owned; tenant identity is derived from trusted request context, never accepted from a client payload.
2. Money is stored as non-negative integer minor units plus an explicit ISO 4217 currency. Never use binary floating-point for persisted or authoritative monetary values.
3. A schedule version is immutable after publication. Corrections create a new version with explicit effective dates and supersession evidence.
4. A single resolution request must return one deterministic applicable schedule or a typed no-match/ambiguous-match outcome. Ambiguity fails closed; do not silently select the cheapest, newest or first matching schedule.
5. No effective-date overlap is allowed for the same normalized scope unless the rule model explicitly defines non-overlapping priority bands and tests prove deterministic resolution.
6. The resolver must verify the programme/curriculum, campus, cohort and term references against active tenant-owned records.
7. Publication requires an authorized requester and an independent approver; requester and approver must differ. Privileged finance actions require recent MFA/step-up according to IAM policy.
8. Published schedules are read-only to ordinary users. Retirement prevents future resolution but does not rewrite prior invoices or ledger entries.
9. Every governed mutation writes audit evidence and a transactional outbox event in the same MongoDB transaction.
10. A quote/preview is not a posted charge. FIN-002 owns account-ledger posting and must persist the resolved schedule/version snapshot used for billing.

## Suggested data contracts

### Fee schedule

- stable schedule ID and tenant ID
- programme ID and curriculum version
- optional campus/cohort/study-mode/student-category scope
- academic term/year reference
- ISO currency code
- immutable version number and lifecycle state
- effective-from/effective-until date-only values
- ordered fee-line references and rule definitions
- created/updated actor and timestamps
- approval evidence, publication timestamp and superseded version reference
- optimistic concurrency version

### Fee line

- stable charge code and bounded display label
- category (tuition, registration, examination, laboratory, library, accommodation or institution-configured category)
- amount in integer minor units
- frequency/period basis (one-time, per term, per credit or per defined unit)
- applicability constraints and effective dates
- optional tax/levy metadata only where configured by institution and applicable law
- active/retired state

### Resolution result

- tenant, student/programme/cohort/term context identifiers
- schedule ID and immutable version
- currency
- ordered line-item breakdown with charge code, amount and rule explanation
- total in integer minor units
- resolution timestamp and policy version
- typed outcome: resolved, no-match, ambiguous, invalid-context or inactive-reference

## API and event boundaries

Authenticated APIs should support:
- create/read/update draft schedules with optimistic concurrency;
- submit for independent approval, approve/reject with reason;
- publish a schedule version, supersede a prior version and retire a schedule;
- list and read immutable version history;
- resolve/preview fees for an authorized tenant-owned academic context;
- query the source evidence used by a billing run.

All list endpoints need bounded pagination and deterministic ordering. Mutations need idempotency keys and transactional audit/outbox records. Domain events should include stable tenant/schedule/version identifiers and no unnecessary student personal data. Event consumers must tolerate duplicate delivery.

## User interface requirements

- Finance administrator: schedule list, filters, draft editor, effective-date controls, charge-line builder, scope selector, version comparison and publication workflow.
- Independent approver: review queue showing immutable change summary, previous/new values, effective dates, scope and reason; approve/reject with reason.
- Registrar/academic administrator: read-only fee preview from the selected programme, cohort and term.
- Student-facing display: only the institution-approved fee breakdown applicable to the student's verified academic context; no editing or direct settlement claims.
- All workspaces must preserve the approved ULMS responsive multi-card/multi-tab design and explicit loading, empty, unauthorized, stale and error states.

## Security, privacy and audit

- Require least-privilege permissions for read, draft write, submit, approve, publish, retire and resolve operations.
- Enforce ABAC against tenant, programme, campus, cohort, academic period and actor role.
- Require segregation of duties for approval and publication; privileged override requires explicit reason and audited step-up.
- Reject secret-shaped, unknown and accessor-backed payload fields.
- Avoid storing sensitive student attributes in fee schedules; keep scope selectors to the minimum needed.
- Log metadata and references, not payment credentials or unnecessary personal data.
- Enforce retention and legal-hold policy for historical schedule and billing provenance.

## MongoDB persistence and concurrency

- Add a versioned migration with strict schema validators.
- Add tenant-scoped unique indexes for schedule identity/version and charge codes.
- Add scope/effective-date lookup indexes that support bounded resolution.
- Prevent overlapping active effective windows for equivalent scope using transactional conflict checks and optimistic concurrency.
- Couple schedule state changes with metadata-only audit and transactional outbox records.
- Ensure transaction rollback leaves neither a partial schedule state nor an orphaned audit/outbox event.

## Required verification

- Unit tests for currency/minor-unit bounds, scope normalization, effective-date boundaries, version immutability and deterministic resolution.
- Property/fuzz tests for overlapping scopes, ambiguous matches, malformed payloads and numeric overflow.
- API tests for authorization, tenant spoofing rejection, inactive academic references, stale version conflicts and bounded pagination.
- Three-member replica-set tests for concurrent publication, overlap races, rollback on audit/outbox failure and tenant isolation.
- Browser E2E for author → independent approver → publish → registrar preview, including rejection and stale-edit paths.
- Accessibility tests for keyboard navigation, focus, form labels/errors, screen-reader announcements, zoom/reflow and mobile controls.
- Operational evidence for audit lookup, metrics, migration rollback strategy and safe schedule retirement.

## Acceptance criteria

FIN-001 is complete only when an authorized institution can define, approve, publish, resolve, supersede and retire fee schedules end-to-end; billing consumes immutable schedule-version snapshots; historical invoices remain reproducible; tenant isolation and transaction invariants pass; and browser/accessibility/operational acceptance is documented. A fee calculator, policy helper, draft form or successful unit-test suite alone is not sufficient.

## Dependencies and next hand-off

- ACA-003 provides active programme and curriculum-version references.
- PLT-006 provides canonical currency and regional settings.
- FIN-002 consumes resolved fee snapshots and owns student account ledger posting.
- FIN-005 supplies approved waiver/scholarship decisions; FIN-001 only exposes eligible scope references and must not apply awards itself.
- FIN-006 consumes ledger/payment evidence for refunds and adjustments.
