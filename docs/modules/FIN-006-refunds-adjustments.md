# FIN-006 — Refunds and financial adjustments

## Implemented increment

Adds immutable draft refund-request validation. The request must reference an original payment, learner and student account; use a positive integer minor-unit amount and matching currency; include a controlled reason code, bounded rationale, canonical UTC request instant and idempotency reference. Canonical instants use whole seconds or exactly three fractional-second digits and the UTC Z designator; offset timestamps and variable fractional precision are rejected. A trusted payment context must confirm the original payment is settled and supply the remaining refundable balance. Caller input cannot provide tenant identity or payout credentials.

A separate approval-evidence contract requires distinct requester and approver identities and authorization/audit references. It does not itself authorize approval or verify the referenced records.

## Financial integrity boundary

The remaining refundable amount must be computed from authoritative settled-payment and refund/chargeback history under the same tenant and currency. Concurrent partial refunds require an atomic reservation/compare-and-set or transaction. A request is not a payout and must not be treated as a ledger reversal until provider and FIN-002 workflows confirm settlement.

## Acceptance still outstanding

- Tenant-scoped refund requests, unique idempotency and atomic remaining-balance reservation.
- IAM-004 approval, segregation of duties, MFA and audit/outbox.
- FIN-002 balanced reversal/adjustment entries and FIN-003 provider disbursement adapters.
- Provider timeout/retry/reconciliation, partial refunds, chargebacks and reversal handling.
- Finance/student workspaces, accessible status history and notifications.
- Cross-tenant, duplicate/concurrency, replica-set, authenticated HTTP and browser E2E acceptance.

FIN-006 remains **In progress**, not complete. This increment validates request/approval metadata only; it does not reserve funds, authorize a refund, reverse a ledger entry or transfer money.
