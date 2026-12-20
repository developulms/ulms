# FIN-004 — Receipts and payment confirmations

## Implemented increment

Adds immutable receipt metadata validation. A receipt can be represented only for a payment explicitly marked settled and verified by the trusted payment integration. The policy validates bounded receipt/payment/account/provider references, positive integer minor-unit amount, uppercase ISO currency, valid UTC settlement/issue instants and chronological order. The returned receipt excludes the verification flag and contains no card, bank-account, provider-secret or authentication data.

## Settlement trust boundary

The \`settlementVerified\` input is not cryptographic proof. Production callers must derive settlement state from the authenticated FIN-003 provider adapter and authoritative payment transition, not from browser input or a caller-controlled flag. Receipt creation must be idempotently linked to the settled payment and balanced FIN-002 ledger entry.

## Acceptance still outstanding

- Verify settlement from signed provider webhooks/API status and reconcile uncertain outcomes.
- Atomic receipt numbering, payment/ledger linkage, unique idempotency and tenant-scoped MongoDB persistence.
- Immutable issue history and reversal/credit-note lifecycle; never erase an issued receipt.
- Audit/outbox, delivery retries, downloadable accessible receipt and recipient authorization.
- Tax/institutional receipt fields and jurisdiction-specific compliance review.
- Authenticated HTTP, provider reconciliation, cross-tenant, replica-set and browser E2E acceptance.

FIN-004 remains **In progress**, not complete. This increment validates metadata only; it does not verify a provider, post a ledger entry, persist or deliver a receipt.
