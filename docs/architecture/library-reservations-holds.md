# LIB-004 — Library reservations and holds

**Date:** 2026-12-20  
**Repository:** developulms/ulms  
**Branch:** `feature/lib-004-library-reservations-holds`  
**Status:** In progress — initial FIFO reservation lifecycle and LIB-003 integration implemented; module not accepted.

## API surface

- `GET /library/holds/me?limit=50` — list holds for the authenticated subject, guarded by `library.hold.read`.
- `POST /library/holds` with `{ catalogRecordId }` — place a hold on an active physical catalog item, guarded by `library.hold.create`.
- `POST /library/holds/:id/cancel` — cancel the subject's queued or ready hold, guarded by `library.hold.cancel`.

## Delivered increment

- Added tenant-owned `library_holds` records with queued, ready, fulfilled, cancelled and expired lifecycle states.
- Active physical items with no current loan or ready hold can become ready immediately; otherwise holds join a deterministic FIFO queue.
- Ready holds have a 72-hour pickup window. Expiry is processed opportunistically when the item queue is accessed, placed against or checked out/returned.
- Cancelling a ready hold promotes the next queued borrower when the item is available.
- Checkout fulfills a ready hold only for its owner; another borrower cannot bypass a ready reservation.
- Returning a loan promotes the next eligible queued hold in the same MongoDB transaction, with a durable outbox event.
- Unique partial indexes enforce one active hold per tenant/item/borrower and one ready hold per tenant/item, and a unique per-item queue sequence.
- Strict migration `0064` requires the strict catalog, loan and outbox validators and refuses incompatible existing collections.
- The Library workspace includes a responsive reservations panel with authenticated list/place/cancel actions, response validation, tenant/session invalidation and pickup expiry display.
- Added service tests for FIFO promotion, cancellation, fulfillment, expiry, authorization and physical catalog eligibility, plus module/migration and frontend wiring tests.

## Policy and operational boundary

The current increment uses a fixed 72-hour pickup window and opportunistic expiry processing. It does not yet include a scheduled expiry worker, notifications, institutional hold quotas, per-user eligibility, staff override workflows, inter-branch transfers or reservation priority rules. It does not create financial fines or fees.

## Verification coverage in this increment

- Service tests cover immediate-ready and queued placement, FIFO promotion after loan return, ready-hold cancellation, owner-only checkout fulfillment, pickup expiry and permission/physical-item restrictions.
- Module-wiring tests assert controller/service registration, loan-service integration points, strict migration registration and uniqueness indexes.
- Frontend tests assert Library workspace mounting, authenticated API paths, response validation, cancellation controls and tenant/session invalidation.
- Passing exact-head CI and live replica-set/browser acceptance are still required before acceptance.

## Remaining acceptance

- Add a durable scheduled expiry worker and borrower/staff notifications with idempotent retry.
- Add versioned institutional reservation quotas, eligibility and priority policy.
- Add librarian-managed holds and verified borrower operations.
- Verify concurrent queue promotion, cancellation, checkout and return races against a live MongoDB replica set over HTTP.
- Complete browser E2E, accessibility, service-worker/offline behavior and exact-head CI.
- Confirm the required permission grants are provisioned through the identity/role governance path.

**Acceptance statement:** initial tenant-scoped FIFO holds are implemented and integrated with LIB-003 transactions; LIB-004 remains In Progress until scheduled expiry/notifications, institutional policy and replica-set/browser acceptance are complete.
