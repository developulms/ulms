# LIB-003 — Circulation and loan management

**Module ID:** LIB-003  
**Workstream:** Library services  
**Dependencies:** LIB-001 (library catalog and holdings), PPL-001 (student/person profile and membership context)  
**Catalogue status:** In progress — trusted-context checkout, renewal, return and lost-item policy foundation implemented; persistent inventory, holds, fines and circulation workspaces remain outstanding.

## Purpose

Coordinate physical library-item circulation for eligible members. A loan must be tenant-scoped, tied to an available copy, bounded by the institution's loan policy and changed only through attributable, versioned lifecycle transitions.

## Implemented foundation

- `services/api/src/library/circulation-policy.ts` creates immutable active loans using trusted tenant, member-eligibility, item-availability and loan-policy context supplied separately from client payload.
- Checkout validates copy availability, member eligibility, tenant alignment, idempotency key, canonical UTC timestamps and maximum loan duration.
- Renewal requires a fresh optimistic version, active loan, current member eligibility, no pending hold, remaining renewal allowance and bounded extension.
- Return and lost-item transitions are attributable, versioned and terminal in this policy.
- Every lifecycle event records actor, timestamp, reason and version; returned values and event history are frozen.
- Lost-item policy does not create a fine or financial charge; assessment belongs to a separately governed FIN-002/LIB-005 workflow.
- Regression tests cover tenant scope, eligibility, copy availability, due-date bounds, policy limits, renewal/hold rules, stale versions, return, lost state and invalid reasons/timestamps.

## Explicitly outstanding

This is a pure policy only. It does not provide:
- authenticated circulation APIs, trusted PPL-001 membership resolution or actual inventory/copy availability queries;
- MongoDB loan/copy collections, unique tenant-scoped checkout idempotency, indexes, migrations or concurrent checkout serialization;
- hold queues, reservations, waitlist ordering, inter-branch transfers or item barcoding/RFID;
- automated overdue calculation, fines, replacement charges, waivers, payment/ledger posting or reconciliation;
- notifications, receipts, renewals through self-service, librarian workbench or student library workspace;
- transactional audit/outbox, durable event consumers, analytics/MAD circulation metrics;
- replica-set integration tests for concurrent copy checkout, stale-version races, duplicate return and rollback;
- responsive browser flows, accessibility evaluation or device/offline acceptance.

## Core invariants

1. Tenant identity, member eligibility, item availability and loan policy are trusted service context, not client assertions.
2. A physical copy cannot have more than one active loan; durable unique/current-loan constraints must serialize concurrent checkout.
3. Checkout, renewal, return and loss transitions are versioned and attributable.
4. Renewal is denied when a hold is pending, member eligibility is revoked, the loan is overdue or the renewal allowance is exhausted.
5. Returned and lost states are terminal in this policy; correction requires an audited compensating workflow.
6. Fines and replacement charges are separate governed financial postings; the loan policy never mutates balances directly.
7. Every durable lifecycle write, audit record and outbox event must commit atomically in a MongoDB replica-set transaction.
8. No whole-module acceptance until APIs, persistence, inventory concurrency, holds, fees, notifications, browser and replica-set tests pass.

## Required next delivery

Integrate the LIB-001 copy registry and PPL-001 membership resolver, implement transactional loan persistence with one-active-loan indexes, holds/reservations, overdue/fines and FIN-002 postings, notification/event delivery, librarian/student circulation workspaces and replica-set/browser/accessibility acceptance.
