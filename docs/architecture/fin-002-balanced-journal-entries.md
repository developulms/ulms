# FIN-002 — Balanced journal entry policy

## Scope

This increment complements the append-only student-account ledger policy with a deterministic balanced journal-entry validator. It validates one single-currency entry before the transactional persistence layer posts it.

## Contract and invariants

- Tenant identity is injected separately from the client payload.
- Each journal entry has a bounded idempotency key and between 2 and 100 postings.
- Each posting has a validated account ID, debit/credit side, positive safe-integer minor-unit amount and three-letter currency shape.
- A journal entry cannot mix currencies; the authoritative currency registry and minor-unit exponent must be resolved from PLT-006 before posting.
- Debit and credit totals must match exactly, with safe-integer overflow rejected.
- Optional memos are bounded and normalized.
- Unknown fields and accessor-backed properties are rejected.
- The normalized entry and nested posting list are immutable.

## Separation from the student account balance policy

`student-account-ledger-policy.ts` maintains a single student account's append-only balance history and exact compensating reversals. `ledger-policy.ts` validates balanced journal postings across accounts. They are complementary domain policies, not interchangeable stores: the service layer must map verified student-account events into balanced journal entries and maintain immutable source links.

## Not implemented by this policy

No chart-of-accounts registry, durable idempotency reservation, MongoDB journal collections, posting service, concurrency serialization, transactional audit/outbox, period close, finance statements or reconciliation is delivered. The service must persist the journal header, postings, source reference, idempotency record, audit and outbox atomically in a replica-set transaction.

## Acceptance

- Prove journal + postings + idempotency + audit/outbox atomicity on a replica set.
- Prove concurrent duplicate requests produce one journal entry.
- Reject unbalanced, mixed-currency, malformed, unsafe and cross-tenant postings.
- Prohibit edits/deletes after posting; corrections use linked compensating entries.
- Reconcile FIN-001 fee charges, FIN-002 student account ledger, FIN-003 settlements and FIN-006 refunds.
