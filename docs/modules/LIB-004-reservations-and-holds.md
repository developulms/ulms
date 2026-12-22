# LIB-004 — Reservations and holds

**Module ID:** LIB-004  
**Workstream:** Library services  
**Dependencies:** LIB-001 (library catalog and holdings), LIB-003 (circulation and loan management)  
**Catalogue status:** In progress — tenant-bound hold queue and lifecycle policy implemented; durable queue, copy allocation and librarian/student workflows remain outstanding.

## Purpose

Allow eligible library members to reserve a title or item while copies are unavailable, manage deterministic waitlists, allocate returned copies fairly, and complete or cancel holds without bypassing circulation policy.

## Implemented foundation

- `services/api/src/library/hold-policy.ts` creates immutable tenant/member-bound hold requests from trusted eligibility, item holdability and tenant hold-policy context.
- Validates hold idempotency, strict request shape, bounded hold lifetime, per-member active-hold limits and duplicate active holds.
- Computes a deterministic FIFO queue position from a trusted hold snapshot; durable sequence allocation and concurrent enqueue serialization remain outstanding.
- Assigns an available copy only to the oldest queued hold, binds a bounded pickup window and rejects expired requests.
- Fulfils a ready hold only against the exact trusted checkout loan for the same tenant, member, item and assigned copy.
- Supports attributable versioned cancellation and expiry; terminal transitions are immutable and optimistic versions reject stale updates.
- Focused tests cover tenant/member boundaries, duplicate holds, active-hold limits, queue priority, copy availability, fulfilment linkage, cancellation and expiry.

## Explicitly outstanding

This is a pure policy only. It does not provide:
- authenticated member/librarian APIs, membership and item resolution, role authorization or policy administration;
- MongoDB hold/waitlist persistence, durable sequence allocation, unique active-hold indexes or concurrency-safe queue advancement;
- transactional coordination with LIB-003 loan creation, copy availability, returns and inventory state;
- notifications, pickup reminders, grace periods, multi-branch transfer, consortial holds or interlibrary loan;
- FIN-002/LIB-005 fine and charge posting, waiver integration or reconciliation;
- librarian queue management and student self-service workspaces;
- transactional audit/outbox, analytics, replica-set integration, browser E2E and WCAG 2.2 acceptance.

## Core invariants

1. Tenant and member identity are trusted server context; clients cannot choose tenant scope or assert eligibility.
2. Only explicitly holdable catalog items may be reserved; digital licensing and physical-copy holds are distinct workflows.
3. Active duplicate holds for the same member/item are rejected; per-member limits are policy controlled.
4. Queue order is deterministic FIFO by placement time with a stable tie-break; durable queue sequence and advancement must be serialized transactionally.
5. An available physical copy is assigned only to the oldest eligible queued hold.
6. A hold can be fulfilled only by the matching member's checkout loan for the assigned copy and item.
7. Pickup deadlines and expiry are explicit; cancelled, fulfilled and expired holds are terminal history.
8. Hold state, copy assignment, loan creation, audit and outbox must commit atomically in MongoDB replica-set transactions.
9. Fines and replacement charges are separate governed financial workflows; the hold policy never mutates balances directly.

## Required next delivery

Implement tenant-scoped hold collections and indexes, durable FIFO allocation, transactional copy/loan/hold coordination with LIB-003, background expiry/reminder workers, authorized librarian/member APIs, MAC hold policy configuration, student/librarian workspaces, audit/outbox, notifications and replica-set/browser/accessibility acceptance.
