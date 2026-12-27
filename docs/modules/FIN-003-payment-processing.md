# FIN-003 — Payment processing

**Module ID:** FIN-003  
**Workstream:** Finance and payments  
**Dependencies:** FIN-002 (student billing and account ledger), INT-001 (integration registry), INT-004 (webhook delivery and verification)  
**Catalogue status:** In progress — payment intent, provider-reference binding and verified provider-event transition policy implemented; provider adapters, durable persistence and payment UX remain outstanding.

## Purpose

Coordinate provider-backed payment attempts for tenant-owned student account charges. A payment must become settled only from provider-authenticated evidence, never from a browser redirect or client-side success claim.

## Implemented foundation

- `services/api/src/finance/payment-event-policy.ts` creates immutable tenant-bound pending payment intents using a trusted tenant identifier injected separately from the request payload.
- Amounts use positive integer minor units and currency is shape-checked pending authoritative PLT-006 ISO registry resolution.
- Payment intent idempotency, student-account, provider, provider-account and purpose references are required.
- Provider payment reference binding is one-time and limited to pending intents.
- Provider events are accepted only with separate verification evidence supplied by a trusted provider adapter. Evidence must match provider, merchant account, provider event ID and payment reference.
- Exact amount/currency matching, canonical UTC timestamps, duplicate provider-event rejection and monotonic status transitions are enforced.
- Payment event history is append-only and frozen; terminal states cannot transition again.
- Regression tests cover tenant scope, intent validation, provider-reference binding, verified authorization/capture, direct capture, provider mismatch, amount/currency mismatch, duplicate events, terminal transitions and timestamp failures.

## Explicitly outstanding

This is a pure policy only. It does not provide:
- provider-specific API clients, checkout sessions, webhook endpoints, cryptographic signature verification, key rotation, replay windows or provider account onboarding;
- trusted tenant/student/account/invoice resolution, authenticated RBAC/ABAC or finance approval policies;
- MongoDB payment-intent/event collections, unique tenant-scoped idempotency/provider-event indexes, schema migrations or concurrent webhook serialization;
- transactional updates to FIN-002 student ledger, audit and outbox, exactly-once posting or reconciliation workers;
- receipts, settlement reports, refunds/chargebacks, disputes, partial payments, instalments, overpayments or FX handling;
- MAC provider configuration, student payment portal, Finance workspace or accessible browser checkout;
- replica-set integration tests for webhook races, duplicate delivery, commit ambiguity, provider outage and rollback.

## Core invariants

1. Tenant identity and student-account ownership are resolved from trusted server context; never accept tenant scope from the client.
2. A browser redirect or client payload is never proof of payment.
3. Only a trusted provider adapter may produce verification evidence; the pure policy does not itself verify signatures or contact providers.
4. Provider, merchant account, event ID, payment reference, amount and currency must match the pending intent.
5. Payment intent idempotency and provider event uniqueness must be enforced durably in MongoDB, not only in memory.
6. State transitions are monotonic; captured, failed, cancelled and voided are terminal in this policy. Refunds and chargebacks are separate compensating workflows under FIN-006.
7. Captured settlement must post the matching FIN-002 ledger credit and audit/outbox evidence atomically in one replica-set transaction.
8. Currency membership and exponent come from versioned PLT-006 registry data; a three-letter regex is not ISO 4217 validation.
9. Never store raw card PAN/CVV in ULMS. Use provider-hosted or tokenized payment methods and minimize payment data.
10. Provider webhook processing must be replay-safe, bounded, observable and recoverable after ambiguous transaction commits.

## Required next delivery

Implement provider adapters and webhook verification/key rotation, tenant-scoped MongoDB persistence with unique indexes, transactional FIN-002 ledger + audit + outbox posting, replay/idempotency and reconciliation workers, receipts and failure/refund/chargeback flows, MAC provider configuration, student/Finance workspaces, and replica-set/browser acceptance.


## Provider-neutral policy increment — 27 December 2026

Adds a provider-neutral immutable payment intent policy and normalized provider-outcome transition validator. Payment intents require stable payment/invoice/provider identifiers, a bounded idempotency key, a positive safe-integer amount in minor currency units, an uppercase three-letter currency and an optional bounded description. The resulting schema-versioned intent starts in the initiated state.

Normalized provider outcomes are checked against provider identity, exact amount and currency, a stable provider transaction reference, and an explicit state-transition table. Failed and cancelled attempts are terminal; refunds can follow success only. The policy must be invoked only after the provider adapter authenticates and normalizes its response.

The policy does not reserve idempotency keys, persist attempts, contact providers, authenticate callbacks, or post ledger entries. A successful provider outcome is not a student-account credit until FIN-002 ledger posting commits. Tenant-scoped persistence, unique idempotency/reference indexes, replica-set duplicate/replay handling, provider adapters and signed callbacks, atomic ledger/outbox integration, payment APIs/UI, and E2E/replica-set acceptance remain outstanding. FIN-003 remains In Progress.