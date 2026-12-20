# FIN-002 — Student billing and account ledger

**Status:** In progress — initial balanced-ledger domain policy only. Transactional persistence, billing workflows and UI are not yet delivered.

## Purpose

Maintain an attributable, tenant-scoped student account ledger for charges, credits, payments, waivers, refunds and adjustments. The ledger is the financial source of truth; displayed balances are derived projections, not mutable balance fields.

## Delivered foundation

- `services/api/src/finance/ledger-policy.ts` validates balanced single-currency journal entries.
- All amounts are positive safe integers in currency minor units; floating-point amounts are rejected.
- Each entry has a bounded idempotency key, unique account references, bounded memos and equal debit/credit totals.
- Unit tests cover balance, currency, precision, malformed inputs, duplicate accounts, bounds and overflow.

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
