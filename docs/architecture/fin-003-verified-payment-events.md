# FIN-003 — Verified payment event policy

## Policy boundary

This module increment is a pure policy. It does not call a payment provider, validate cryptographic signatures, persist records or post ledger entries.

## Lifecycle

1. Create a pending payment intent with a trusted tenant ID, student-account reference, provider and merchant account, amount in integer minor units, currency, idempotency key and purpose reference.
2. Bind the provider-created payment reference exactly once.
3. A provider adapter verifies a webhook signature or performs authenticated provider API read-back. It then supplies a separate verification evidence object to the policy.
4. The policy checks that the evidence and event match the expected provider, merchant account, event ID and provider payment reference; exact amount/currency and canonical event timestamps must match.
5. A monotonic state machine records authorization, capture, failure, cancellation or void. Duplicate provider event IDs and terminal-state transitions are rejected.

## Trust assumptions and limitations

The `outcome: verified` evidence field is a trusted service-boundary assertion. It is not proof by itself. Only the provider adapter may construct it after actual signature verification or authenticated API read-back. The policy must never be exposed as an unauthenticated public API accepting arbitrary verification evidence.

The policy uses a three-letter currency shape check only. The service must resolve actual ISO 4217 membership and minor-unit exponent from PLT-006.

## Atomicity and replay

Production acceptance requires tenant-scoped unique indexes for intent idempotency and provider event identity, concurrent delivery serialization, and a single replica-set transaction that records the verified capture, FIN-002 ledger credit, audit event and outbox event. The webhook endpoint must safely handle provider retries and ambiguous commit results without double-posting.

Refunds, chargebacks and disputes belong to compensating workflows; they must not rewrite a captured payment event.
