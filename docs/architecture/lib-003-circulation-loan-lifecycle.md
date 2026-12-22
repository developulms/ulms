# LIB-003 — Circulation and loan lifecycle policy

## Trust boundary

The policy accepts trusted tenant context, member eligibility, copy availability and loan-policy objects separately from the request payload. The API must resolve each from authoritative tenant-scoped services; it must not trust a client-supplied "eligible" or "available" flag.

## State model

A checkout creates an active loan with version 1 and a checkout event. Renewals require active status, a matching tenant and policy, a current optimistic version, eligible membership, no pending hold, an available renewal allowance and a bounded new due date. Return and lost-item operations require the current version and create terminal, attributable events.

## Financial boundary

The policy does not calculate fines or replacement charges. A separate fines/fees workflow must create authorized ledger postings through FIN-002 with transactional audit/outbox evidence. Loan state and student balance must not be coupled through unverified client calculations.

## Persistence requirements

Production service acceptance requires a tenant-scoped loan collection, one-active-loan-per-copy constraint, checkout idempotency, optimistic version control, indexes for member/copy/due-date queries, migration/rollback, and a replica-set transaction that writes loan state, audit and outbox atomically. Concurrent checkout races must prove that exactly one borrower obtains a copy.

## Not implemented

No API, MongoDB persistence, holds, inventory mutation, fine calculation, payment posting, notification, librarian/student UI or browser accessibility acceptance is provided by this pure policy.
