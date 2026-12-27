# LIB-005 — Library fines and charges

## Implemented increment

Adds a deterministic library fine assessment policy. It calculates overdue days from UTC due and assessment instants, applies configured grace days, multiplies by a positive daily rate in integer minor currency units, and caps the result at the configured maximum. The returned schema-versioned assessment is immutable and records the policy, loan and item references used for calculation. Input handling rejects proxies, symbols, accessors, non-enumerable fields and unsupported keys; it snapshots only own enumerable data properties before validation so caller-controlled getters are never invoked.

The current rule counts any partial 24-hour period after the due instant as one overdue day, then subtracts the configured grace period. This is a technical default for the policy function, not a claim that every institution uses the same fine schedule; institutions must configure and approve their own policy.

## Security and accounting boundaries

Tenant, patron/student, account, ledger and waiver identity fields are rejected from the input. The caller must load the authoritative loan and approved policy under trusted tenant context and separately authorize assessment. This policy does not determine whether the loan is still open, whether the patron is exempt, whether a waiver is approved, or whether the charge is collectible.

No ledger posting occurs here. A charge must be posted through FIN-002 in a tenant-scoped transaction with audit/outbox and idempotency protection. Fine calculation alone must never create a receivable.

## Acceptance still outstanding

- Tenant-scoped library loan and fine policy persistence, validators and indexes.
- Integration with authoritative LIB-003 loan state and actual returned/due timestamps.
- Fine assessment lifecycle, dispute and independent waiver approvals.
- Atomic FIN-002 ledger posting, idempotency and transactional audit/outbox.
- Replica-set tenant isolation, duplicate assessment and concurrent return/assessment tests.
- Borrower and librarian workspaces, accessible browser E2E and MAD reconciliation visibility.

LIB-005 remains **In progress**, not complete. This increment calculates an assessment only; it does not persist fines, approve waivers or charge a student account.


## Deterministic fine assessment policy — 27 December 2026

Adds a deterministic fine assessment function using UTC due/assessment instants, configured grace days, integer minor currency units and a maximum cap. The immutable schema-versioned result identifies the loan, item and policy. Inputs are snapshotted from own enumerable data properties; accessors, proxies, symbols, hidden fields, unsupported keys and malformed values are rejected.

The current technical default counts each partial 24-hour period after due as one overdue day, then subtracts the configured grace period. Institutions must approve and configure their own schedules. This function does not authorize or persist a fine, determine loan status or exemptions, approve waivers, or post a ledger charge. A charge must be posted through FIN-002 in a tenant-scoped transaction with audit/outbox and idempotency. Loan/policy persistence, LIB-003 authoritative return/due integration, waiver/dispute workflow, FIN-002 posting, concurrency/replica-set tests, workspaces and E2E remain outstanding. LIB-005 remains In Progress.