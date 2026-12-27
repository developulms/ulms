# ULMS fee schedule governance

## Current FIN-001 delivery slice

The Finance API now manages tenant-scoped fee schedules as immutable versioned records:

- Draft creation starts at version 1. Draft edits require the caller's expected version and append a separate immutable version snapshot.
- Publishing is a separate permissioned transition. It requires trusted recent MFA evidence, validates the current version and prevents overlapping effective periods across intersecting institution/program/term scopes for the same currency.
- A per-tenant, per-currency transactional scope guard serializes concurrent publication attempts so two schedules cannot race through the overlap check.
- Program-scoped schedules require an active tenant academic-program registry record. Term-scoped schedules require a published academic calendar and a usable term; effective dates must remain within that term.
- Published term-scoped schedules register a `finance` dependency with the academic term dependency registry in the same MongoDB transaction. Retirement requires a reason, releases the dependency and requires trusted recent MFA.
- Fee lines use integer `amountMinor` values, explicit frequency and mandatory flags. No floating-point currency amounts are stored. Fee schedule currency codes are validated against the runtime ISO 4217 currency set, and the strict MongoDB schema validator applies the same supported-code enum.
- Every create, version, publish and retire operation writes both a transactional outbox event and an append-only tenant audit record in the same transaction.
- Migration 0064 creates strict schema-validated schedule, version, scope-guard and audit collections with tenant/status/effective-period/version/timeline indexes.

## API and workspace

- `GET /finance/fee-schedules`: bounded tenant schedule listing.
- `POST /finance/fee-schedules`: create a version-one draft.
- `PATCH /finance/fee-schedules/:scheduleId`: append a new draft version using optimistic concurrency.
- `GET /finance/fee-schedules/:scheduleId/versions`: immutable version history.
- `GET /finance/fee-schedules/:scheduleId/audit`: append-only lifecycle audit timeline.
- `POST /finance/fee-schedules/:scheduleId/publish`: publish the current version.
- `POST /finance/fee-schedules/:scheduleId/retire`: retire a published schedule with a reason.

The responsive Finance workspace supports draft creation, multiple fee lines, version history, publication, retirement and audit review. It shows live authenticated data only; it does not seed demo financial data.

## Explicit scope limits and remaining acceptance

FIN-001 does not yet create student invoices, account ledgers, payment intents, receipts, refunds, scholarships or reconciliation entries. Those remain separate finance modules.

Remaining acceptance:
- Add cohort-level scope after a governed cohort resource type exists.
- Validate currency codes and minor-unit exponents against a versioned ISO-4217 reference dataset.
- Add active invoice/charge dependency checks before retirement.
- Run replica-set HTTP acceptance for tenant isolation, concurrent overlap publication, term cancellation races and audit atomicity.
- Complete authenticated browser, accessibility and finance-domain policy acceptance.

**Status: versioned fee schedule foundation implemented; FIN-001 remains In Progress and is not production-verified.**
