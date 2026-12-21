# INT-004 — Payment orchestration

## Purpose
Coordinate payment attempts across configured provider adapters and verified callback intake without coupling ULMS accounting semantics to any provider.

## Current implementation slice
The initial policy foundation:
- creates immutable payment intents bound to a tenant, invoice, provider adapter, amount in minor units, currency, UUID idempotency key and bounded UTC expiry;
- models pending and terminal provider outcomes with explicit transition rules;
- binds callback events to the exact tenant, provider adapter and attempt;
- rejects unsupported transitions, post-expiry success and terminal-state reversal;
- treats duplicate provider event IDs idempotently;
- permits provider references to be absent on non-success outcomes but requires one before success;
- does not make network calls, reserve funds, post ledger entries or claim settlement.

## Required next implementation
1. Persist attempts and event receipts in tenant-scoped MongoDB collections with strict validators and unique indexes for tenant/idempotency and tenant/provider/event identity.
2. Initiate provider calls only through INT-001 adapters; never expose secrets to browsers or persist secret material in attempt documents.
3. Verify callbacks with INT-002 raw-body signature/timestamp verification before applying the transition policy.
4. Persist state transitions, event receipts and outbox records atomically; handle duplicate-key and write-conflict races idempotently.
5. Add authenticated HTTP initiation/status routes with explicit permissions, trusted tenant context, invoice ownership and amount/currency validation, and rate limits.
6. Implement bounded retry/backoff only for transient failures; do not retry permanent declines or ambiguous outcomes blindly.
7. Reconcile asynchronous provider status without fabricating success.
8. Keep ledger posting in FIN-002, payment processing policy in FIN-003 and receipts in FIN-004; INT-004 orchestrates providers but does not own accounting.
9. Add replica-set HTTP tests for cross-tenant access, duplicate idempotency, duplicate callback delivery, callback races, rollback and outbox atomicity.
10. Add browser journeys, accessibility evidence, provider sandbox tests, operational dashboards and runbooks.

## Acceptance boundary
This is an in-progress policy-only slice. It is not a live payment connector, payment gateway, ledger posting implementation, provider certification or production payment acceptance.
