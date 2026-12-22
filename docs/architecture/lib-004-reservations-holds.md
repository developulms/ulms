# LIB-004 — Reservations, FIFO holds and copy allocation

## Scope

This increment provides a deterministic policy foundation for tenant-bound holds and reservations over physical library items. It complements LIB-003 circulation; it does not persist holds, reserve copies or execute checkout transactions.

## Lifecycle

1. **Place:** require trusted tenant, actor, member eligibility, holdable item policy, bounded idempotency key and reason. Reject duplicate active member/item holds and enforce the tenant's active-hold limit.
2. **Queue:** derive a deterministic FIFO position from a trusted tenant-scoped queue snapshot. Stable ordering uses placement timestamp and hold ID as a tie-break. Durable sequence allocation and concurrent enqueue serialization remain service responsibilities.
3. **Assign:** when a copy becomes available, assign only to the oldest unexpired queued hold for that item. Record a bounded pickup window.
4. **Fulfil:** complete the hold only when the exact LIB-003 loan matches tenant, member, item and assigned copy, and checkout occurs within the pickup window.
5. **Cancel/expire:** record attributable, versioned terminal events; expire a ready hold only after its pickup deadline.

## Security and correctness invariants

- Tenant, member eligibility, item holdability and actor identity are trusted service context; client assertions are not authorization evidence.
- Queue and prior-hold snapshots must be tenant-scoped. The pure policy cannot serialize concurrent enqueue/assignment; durable unique indexes and transactions are mandatory.
- One active hold per member/item and per-member hold limits are enforced by the policy snapshot and must also be enforced durably.
- FIFO ordering must not be bypassed by a later member when an earlier unexpired queued hold exists.
- A hold is fulfilled only by the exact matching circulation loan. Hold state, copy assignment, loan creation, audit and outbox must commit atomically.
- Physical-copy holds are distinct from digital-resource licensing; only catalog items marked holdable may enter this queue.
- Fees, overdue fines and replacement charges are separate financial workflows; this policy never changes a student balance.

## Not implemented

No authenticated APIs, durable queue sequence, MongoDB hold collection/indexes, copy reservation lock, transaction with LIB-003, background expiry/reminder worker, notifications, member/librarian workspace, financial integration, replica-set acceptance or browser/accessibility testing is delivered.
