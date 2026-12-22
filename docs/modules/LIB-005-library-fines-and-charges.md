# LIB-005 — Library fines and charges

**Programme status:** In progress on this proposal branch; not merged or accepted.  
**Dependencies:** LIB-003 circulation/loan management; FIN-002 student billing and account ledger.

## Purpose

Assess tenant-governed overdue, lost-item replacement and damaged-item charges from authoritative circulation history and library policy. Charge assessment must be deterministic, attributable and reconcilable with the institutional financial ledger without letting the library domain post directly to financial accounts.

## Implemented foundation

- `assessLibraryCharges` accepts a separately supplied trusted tenant ID, a current LIB-003 loan projection, versioned tenant charge-policy evidence, and optional post-return item-condition inspection evidence.
- Enforces tenant and loan identity binding, strict object shape, canonical UTC timestamps, positive source-loan versions, terminal event uniqueness/version matching and current policy effectiveness.
- Derives the overdue cutoff from the authoritative return/lost event; active loans use the server-supplied assessment time.
- Computes overdue days with an explicit UTC elapsed-day rule, configurable grace period, daily minor-unit rate and maximum cap.
- Adds replacement charges only for a loan whose authoritative state is lost; adds damage fees only from tenant/copy-matched inspection evidence created after return and before assessment.
- Validates currency shape, non-negative safe-integer minor-unit amounts, policy version, idempotency key and safe arithmetic.
- Returns an immutable assessment with typed line items, source loan version, currency, total and idempotency key.
- Focused tests cover overdue/grace/cap arithmetic, no-charge cases, return/lost cutoffs, damage evidence, tenant mismatch, malformed policy and stale/ambiguous terminal history.

## Architecture and invariants

1. LIB-003 loan history is authoritative; this policy never mutates the loan or invents a lost/returned state.
2. Trusted tenant context is supplied by the service boundary and is never read from the client payload.
3. Terminal events are the charge cutoff and must match the current loan version.
4. Damage is charged only from trusted post-return item inspection evidence.
5. All money is integer minor units with one explicit currency per assessment; ISO 4217 membership and currency exponent must be resolved through PLT-006 before assessment.
6. The policy produces an assessment only. It does not create invoices, debit student accounts, write FIN-002 ledger entries, create waivers or persist idempotency reservations.
7. A transactional service must reserve tenant-scoped idempotency, persist the immutable charge assessment, create the corresponding FIN-002 journal entry, and append audit/outbox records atomically.
8. Waivers, refunds and adjustments require separate reasoned authorization and independent approval; they must never rewrite the original assessment.

## Not yet implemented / acceptance gaps

- Tenant-scoped versioned fine-policy registry and currency/minor-unit lookup.
- Authenticated librarian/member APIs and permission seeding.
- Durable charge assessment and unique idempotency persistence.
- Transactional posting to FIN-002 with account resolution, reversal/waiver lifecycle and reconciliation.
- Scheduled overdue assessment worker and deterministic re-assessment/replay behavior.
- Notices, payment collection, member dispute/appeal and staff adjustment workflows.
- Librarian and member workspace integration.
- Replica-set tests for concurrent assessments, duplicate events, return/lost races, idempotent journal posting and transaction rollback.
- Browser E2E, audit/outbox verification and WCAG 2.2 acceptance.

**Current acceptance:** pure assessment policy and unit tests only. LIB-005 remains In progress and must not be called complete.
