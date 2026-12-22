# LIB-005 — Fine and charge assessment architecture

## Source of truth

LIB-003 owns loan state and immutable circulation events. LIB-005 reads that evidence and applies a tenant-owned versioned charge policy. FIN-002 owns account balances and immutable journal entries. LIB-005 must not write directly into the financial ledger.

## Assessment flow

1. The authenticated service resolves trusted tenant/member/loan identity and loads the current loan, immutable terminal events, tenant charge policy and (when needed) trusted post-return item inspection.
2. The pure assessment policy verifies tenant binding, policy effective dates, current loan version and terminal-event provenance.
3. It computes overdue days using UTC elapsed time, applies the grace period, daily rate and cap, then adds a replacement fee for lost items or a damage fee only when a post-return inspection records damage.
4. The service reserves an idempotency key and persists the immutable assessment.
5. A separate financial orchestration service resolves the tenant's member receivable and library revenue accounts and creates a balanced FIN-002 journal entry in the same MongoDB transaction as the charge assessment, audit event and outbox record.
6. Payment, waiver, dispute and adjustment workflows are separate versioned transitions. They do not edit the original charge assessment or journal history.

## Money and time rules

- Amounts are positive/non-negative safe integer minor units; do not use floating-point currency.
- Currency is one ISO 4217 code per assessment; the PLT-006 registry supplies membership and minor-unit exponent.
- UTC timestamps are canonical ISO strings. Overdue days are `ceil((chargeCutoff - dueAt) / 86,400,000)`, less the configured grace days, floored at zero.
- Overdue totals are capped by the policy. Multiplication and aggregation must remain within safe integer range.
- The cutoff is the immutable `returned` or `marked_lost` event for terminal loans; active loans use server-side assessment time.

## Failure and concurrency behavior

- Foreign tenant, missing loan, mismatched member/copy, ambiguous terminal events, stale event version, expired policy, malformed money or invalid inspection evidence fail closed.
- The persistence layer must enforce a unique tenant/idempotency key and a unique source loan/policy version/charge cycle where applicable.
- A return/lost race must serialize against the current loan version. A retry must reuse the exact assessment/ledger idempotency key and never double-charge.
- Ledger posting, assessment, audit and outbox writes must commit or roll back together on a replica set.

## Current implementation boundary

Only the pure assessment policy and focused unit tests are implemented in this increment. Registry, APIs, persistence, FIN-002 posting, workers, workspace, replica-set and browser acceptance remain outstanding.
