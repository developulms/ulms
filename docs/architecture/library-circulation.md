# LIB-003 — Library circulation and loan management

**Date:** 2026-12-20  
**Repository:** developulms/ulms  
**Branch:** `feature/lib-003-library-circulation-loans`  
**Status:** In progress — initial self-service circulation lifecycle implemented; module not accepted.

## API surface

- `GET /library/loans/me?limit=50` — borrower-only history, guarded by `library.loan.read`.
- `POST /library/loans/checkout` with `{ catalogRecordId }` — self-checkout, guarded by `library.loan.checkout`.
- `POST /library/loans/:id/renew` with `{ expectedUpdatedAt }` — borrower renewal, guarded by `library.loan.renew`.
- `POST /library/loans/:id/return` with `{ expectedUpdatedAt }` — borrower return or librarian `library.loan.return.manage` grant.

## Delivered increment

- Added tenant-owned loan records in `library_loans`, linked to active physical catalog records.
- Added authenticated self-service checkout, borrower loan history, renew and return APIs.
- Checkout is transactional, assigns a 21-day initial period, and appends `library.loan.checked-out` to the transactional outbox.
- A strict partial unique index permits at most one active loan per catalog item in a tenant; concurrent duplicate checkout attempts become a conflict.
- Renewal uses an optimistic `expectedUpdatedAt` concurrency token, permits at most two renewals, extends the due date by 14 days and refuses overdue loans.
- Return uses optimistic concurrency, is permitted to the borrower or a subject with the explicit librarian `library.loan.return.manage` grant, and appends a transactional outbox event.
- Read/checkout/renew/return permissions are checked in the service boundary. Borrower queries are restricted to the authenticated subject and tenant.
- Added strict MongoDB validator and tenant-scoped indexes in migration `0063`, registered after catalog and digital-resource migrations. Existing incompatible collections are not silently modified.
- Mounted a responsive circulation panel in the Library workspace, using authenticated APIs, response validation, tenant/session invalidation, due-date/overdue display and renewal/return actions.
- Added focused service, module-wiring, migration and frontend tests.

## Current policy boundary

The first increment is self-service and uses fixed defaults: 21-day loan, up to two 14-day renewals. It does not yet implement configurable institutional loan rules, holds/reservations, fines, staff-mediated issue to another borrower, borrower eligibility rules, or per-material loan periods. It does not silently create financial charges. Returned loan records are retained with their return timestamp and actor attribution; this increment does not delete loan history or create fines/ledger entries.

## Verification coverage in this increment

- Service tests cover transactional checkout/outbox linkage, physical-versus-digital eligibility, duplicate active-item rejection, renewal ceilings and stale timestamps, borrower ownership, librarian return grants, and permission denials.
- Module-wiring tests assert API/controller registration, strict migration registration and the active-item uniqueness index.
- Frontend tests assert Library workspace mounting, authenticated API paths, response validation, tenant/session invalidation and bounded renewals.
- These tests are present in the repository; passing exact-head CI and live replica-set/browser acceptance are still required before acceptance.

## Remaining acceptance

- Add institutional loan policies and material/user-type eligibility rules with effective-dated versions.
- Add librarian workflows to issue/return items for verified tenant members, with membership validation and audit.
- Add holds/reservations and queue-aware renewal restrictions as part of LIB-004 integration.
- Add item-level copy/condition/availability tracking if required by the final catalog model.
- Verify concurrent checkout and renew/return races against a live MongoDB replica set over HTTP.
- Complete browser E2E, accessibility and exact-head CI/build checks.
- Verify that all required permission grants are provisioned through the identity/role governance path.

**Acceptance statement:** initial tenant-scoped self-service circulation is implemented; LIB-003 remains In Progress until institutional policy, librarian operations and replica-set/browser acceptance are complete.
