# FIN-002 — Student billing and account ledger

**Status:** In progress — deterministic tenant-bound balanced-ledger policy only. Transactional persistence, billing workflows and UI are not yet delivered.

## Purpose

Maintain an attributable, tenant-scoped student account ledger for charges, credits, payments, waivers, refunds and adjustments. The ledger is the financial source of truth; displayed balances are derived projections, not mutable balance fields.

## Delivered foundation

- `services/api/src/finance/ledger-policy.ts` validates balanced single-currency journal entries.
- The tenant identifier is supplied separately by the trusted service boundary, never accepted from the client payload.
- All amounts are positive safe integers in currency minor units; floating-point amounts are rejected.
- Each entry has a bounded idempotency key, bounded account identifiers, bounded memos and equal debit/credit totals.
- Strict runtime object-shape checks reject unknown keys and accessor-backed properties.
- Normalized entry and posting records are immutable.
- Currency codes are checked against the runtime ISO 4217 currency set for both new entries and reconstructed historical ledger state; unsupported three-letter values are rejected. Currency minor-unit exponent handling remains a fee-schedule / money-formatting integration responsibility.
- Unit tests cover balance, tenant binding, precision, ISO 4217 currency membership, malformed/accessor-backed inputs, repeated accounts, bounds, immutability and overflow.

## Required transactional implementation

1. Introduce tenant-owned chart-of-account and journal collections with strict MongoDB validators and controlled indexes.
2. Persist journal header and postings as immutable records in one replica-set transaction.
3. Reserve tenant-scoped idempotency keys in the same transaction; return the original result on safe retries and reject payload/key mismatches.
4. Derive account/student balances from posted entries or rebuildable projections; never overwrite posted history.
5. Link charge creation to a published FIN-001 fee schedule and a valid student/enrolment context.
6. Require permissioned, reasoned adjustments and reversals. Corrections create compensating entries; posted lines are never edited or deleted.
7. Atomically append audit and transactional outbox events with the journal transaction.
8. Enforce tenant scope from trusted request context and test cross-tenant reads/writes through HTTP.
9. Deliver student and finance-staff workspaces with permissions, pagination, statement views and clear pending/posted/reversed states.
10. Add reconciliation, period close, reporting, retention and operational runbooks.

## Additional policy slice delivered in this branch

- A linked compensating-entry policy reconstructs and revalidates the original balanced journal under trusted tenant context.
- It swaps debit/credit sides for every original posting, preserves account, amount, currency and memo, requires a new idempotency key and bounded reason, and returns immutable linked output.
- It rejects cross-tenant source entries, malformed/unknown request fields and reuse of the original idempotency key.
- This policy cannot determine whether an entry is posted, already reversed or eligible for reversal; the service must load the authoritative journal and enforce one-time reversal transactionally.

## Acceptance gates

- [ ] Replica-set integration tests prove atomic journal + postings + idempotency + outbox.
- [ ] Concurrent duplicate submissions produce exactly one journal entry.
- [ ] Unbalanced, cross-currency, malformed and overflow entries are rejected.
- [ ] Posted entries cannot be edited or deleted; corrections use linked reversals.
- [ ] Student account access is limited to the authenticated student and tenant.
- [ ] Staff posting and adjustment permissions are enforced server-side.
- [ ] Balances and statements reconcile to immutable postings.
- [ ] Finance workspace uses live authorized APIs and no mock balances.
- [ ] FIN-001 fee schedule integration and downstream payment reconciliation pass.

This policy does not itself post financial transactions and must not be presented as a production ledger until the transactional service and acceptance gates are complete.
