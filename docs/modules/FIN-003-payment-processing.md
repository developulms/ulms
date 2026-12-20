# FIN-003 — Payment processing

## Implemented increment

Adds a provider-neutral payment intent policy and normalized provider-outcome transition validator. Payment intents require stable payment/invoice/provider identifiers, a bounded idempotency key, a positive safe-integer amount in minor currency units, an uppercase three-letter currency and an optional bounded description. The resulting schema-versioned intent is immutable and starts in the initiated state.

Normalized provider outcomes are checked against the selected provider, exact amount and currency, a stable provider transaction reference, and an explicit state-transition table. Failed and cancelled attempts are terminal; refunds can follow success only. This policy does not itself authenticate a provider response: callers must invoke it only after the relevant provider adapter has authenticated and normalized the response.

## Security and accounting boundaries

Tenant, student/account identity, authorization, status and ledger linkage are not accepted from caller-controlled intent payloads. These must be derived from trusted request context and finance services. Amounts are represented in integer minor units to avoid floating-point currency arithmetic.

The policy does not reserve idempotency keys, persist payment attempts, contact providers, authenticate callbacks, or post financial entries. A successful provider outcome must not be treated as a posted student-account credit until the separate FIN-002 ledger transaction commits.

## Acceptance still outstanding

- Tenant-scoped MongoDB Native payment-attempt collection, schema validator and unique idempotency/provider-reference indexes.
- Durable idempotency reservation and duplicate/concurrent callback handling in replica-set transactions.
- Provider adapters, secret management, authenticated callbacks and INT-002 webhook integration.
- Atomic ledger posting and transactional outbox with FIN-002; immutable reconciliation and refund/chargeback handling.
- Payment initiation/status APIs, student/finance workspaces and accessible browser E2E.
- Cross-tenant, replay, mismatch, retry, reconciliation and replica-set acceptance tests.

FIN-003 remains **In progress**, not complete. This increment is a pure policy foundation only; it does not initiate, receive, settle or reconcile real payments.
