# FIN-002 — Student billing and account ledger

**Module ID:** FIN-002  
**Workstream:** Finance and payments  
**Dependencies:** FIN-001 (fee structure and pricing rules), PPL-001 (student identity/account context)  
**Catalogue status:** In progress — append-only student-account policy and balanced double-entry journal policy foundations implemented; authenticated posting and end-to-end billing remain outstanding.

## Purpose

Maintain a trustworthy, tenant-scoped student account ledger that records charges, payments, credits, waivers, scholarships, refunds and controlled adjustments. The ledger is the authoritative financial history for each student account; balances are derived from immutable entries and never silently overwritten.

## Implemented foundation

`services/api/src/finance/student-account-ledger-policy.ts` and `services/api/test/student-account-ledger-policy.test.cjs` implement a pure policy increment:

- Tenant, account, currency, actor, source and idempotency identifiers are required.
- Ledger account scope (tenant, account and currency) is immutable.
- Entries use positive safe-integer minor units; debit increases amount due and credit reduces it. Credit balances are permitted.
- Effective and recorded timestamps must be canonical ISO timestamps; future-effective entries are rejected.
- Append-only immutable entries and balances are returned as frozen values.
- Duplicate entry IDs and idempotency keys are rejected by the policy.
- Reversals must reference an existing entry, exactly offset its amount and direction, and can occur only once.
- Focused regression tests cover balance arithmetic, overflow, scope changes, duplicate keys, invalid money, and reversals.

## Balanced journal entry foundation

`services/api/src/finance/ledger-policy.ts` and `services/api/test/finance-ledger-policy.test.cjs` provide a complementary pure policy for balanced journal postings:

- Tenant identity is injected from trusted context.
- Entries contain 2–100 positive safe-integer minor-unit postings in one currency.
- Debit and credit totals must balance; mixed currencies and safe-integer overflow are rejected.
- Idempotency-key shape, account identifiers, bounded memos, strict object shape and immutability are enforced.
- The policy is a validator only; durable idempotency, chart-of-account resolution and atomic journal/audit/outbox persistence remain service-layer requirements.

See [balanced journal architecture](../architecture/fin-002-balanced-journal-entries.md).

## Explicitly outstanding

This is a pure policy only. It does not yet provide:
- trusted tenant-context injection, student/account reference resolution or authenticated RBAC/ABAC APIs;
- MongoDB collections, schema validators, indexes, migrations, unique idempotency constraints or transactional persistence;
- transactional audit and outbox writes, retry-safe posting or cross-service event consumers;
- fee-schedule resolution and immutable source-schedule/version snapshots for charge posting;
- payment-provider settlement ingestion, receipts, scholarship/waiver application, refund execution or reconciliation;
- Finance workspace, student account statement, browser accessibility or replica-set HTTP acceptance.

## Core invariants

1. A ledger is scoped to exactly one tenant, student account and currency; all are resolved from trusted server-side records.
2. Persisted monetary values use integer minor units and an authoritative currency registry from PLT-006. Three-letter shape validation is not proof of ISO 4217 membership.
3. Entries are append-only. Corrections use compensating entries; no ordinary update or delete may rewrite history.
4. Idempotency must be enforced by durable unique constraints in the same transactional boundary as the entry and outbox record. The pure policy's in-memory duplicate check is not a concurrency guarantee.
5. Every debit/credit source must reference verified tenant-owned evidence: published FIN-001 fee schedule/version, settled payment, approved award, authorized adjustment or refund.
6. Reversals are exact, attributable, one-time compensating entries and never erase the original.
7. A balance is the deterministic sum of debit amounts minus credit amounts. A negative balance is a credit balance, not a validation error.
8. Posting, audit and outbox writes commit atomically in MongoDB replica-set transactions.
9. Historical ledger statements preserve source identifiers, effective/recorded timestamps, actor, reason, currency and immutable entry order.
10. No payment is considered settled from a browser redirect or client assertion; settlement must be verified by the provider adapter (FIN-003/INT-004).

## Required next delivery

Implement tenant-scoped MongoDB persistence with unique indexes for entry IDs and idempotency keys, source-reference validation, transactional ledger + audit + outbox posting, bounded statement pagination, authenticated account APIs, and replica-set tests proving cross-tenant isolation, concurrent idempotency, reversal atomicity and rollback. Then integrate FIN-001 fee resolution and FIN-003 verified settlement.
