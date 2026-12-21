# INT-004 — Payment orchestration

## Purpose
Coordinate a payment attempt across a configured provider adapter and verified callback intake without coupling ULMS financial ledger semantics to a provider.

## Current implementation slice
The initial policy foundation:
- creates immutable payment intents with tenant, invoice, provider, currency, minor-unit amount, UUID idempotency key and bounded UTC expiry;
- models created, pending and terminal provider outcomes;
- binds callback events to the exact tenant, provider adapter and attempt;
- rejects unsupported transitions, post-expiry success and terminal-state reversal;
- records provider event identifiers for deterministic duplicate handling;
- allows provider references to be absent on non-success outcomes but requires a valid reference before success;
- explicitly does not make network calls, reserve funds, post a ledger entry or claim settlement.

## Required next implementation
1. Persist attempts and event receipts in tenant-scoped MongoDB collections with strict validators and unique indexes for tenant/idempotency and tenant/provider/event identity.
2. Initiate provider calls only through INT-001 adapters; never expose secret material to the browser or store it in attempt documents.
3. Verify callbacks with INT-002 raw-body signature/timestamp verification before calling the transition policy.
4. Use a transaction to persist state transition, provider-event receipt and outbox event; handle duplicate-key and write-conflict races idempotently.
5. Add authenticated HTTP initiation/status routes with explicit permissions, trusted tenant context, amount/currency/invoice ownership checks and rate limits.
6. Implement bounded retry/backoff for transient provider failures only; do not retry permanent declines or ambiguous outcomes blindly.
7. Reconcile asynchronous provider status and support pending/unknown states without fabricating success.
8. Keep ledger posting in FIN-002, payment processing policy in FIN-003 and receipts in FIN-004; INT-004 orchestrates providers but does not own accounting.
9. Add replica-set HTTP tests for cross-tenant access, duplicate idempotency, duplicate callback delivery, callback races, rollback and outbox atomicity.
10. Add browser journeys, accessibility evidence, operational dashboards, provider sandbox tests and runbooks.

## Acceptance boundary
This is an in-progress policy-only slice. It is not a live payment connector, payment gateway, ledger posting implementation, provider certification or production payment acceptance.
