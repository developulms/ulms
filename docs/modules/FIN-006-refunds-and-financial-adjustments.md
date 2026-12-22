# FIN-006 — Refunds and financial adjustments

**Module ID:** FIN-006  
**Workstream:** Finance and payments  
**Dependencies:** FIN-002 (student billing and account ledger), FIN-003 (payment processing)  
**Catalogue status:** In progress — pure refund request, maker-checker review and verified provider outcome policy implemented; durable refund orchestration remains outstanding.

## Purpose

Provide controlled, attributable refunds and financial adjustments linked to captured payments and student account ledger entries. Refunds must never be initiated from a browser assertion, silently over-refund a payment, or bypass independent approval.

## Implemented foundation

- `services/api/src/finance/refund-policy.ts` creates immutable tenant-bound refund requests from trusted captured payment and matching ledger evidence.
- Requires a captured payment with provider reference and captured event; the original FIN-002 ledger credit must match tenant, account, payment, amount and currency.
- Uses positive safe-integer minor units and currency matching. Currency membership/exponent still comes from PLT-006's authoritative registry.
- Tracks prior refund reservations across requested, approved, submitted and settled states and prevents cumulative refunds exceeding the captured payment amount.
- Requires stable idempotency key, reason code, bounded explanation and canonical UTC timestamp.
- Enforces maker-checker separation: the requester cannot approve or reject their own refund.
- Provider settlement/failure is accepted only with separate verification evidence matching provider, merchant account, payment reference, refund reference, event ID, amount and currency.
- Regression tests cover payment/ledger evidence, tenant boundaries, reservations, duplicate identities, maker-checker separation, provider verification and terminal outcomes.

## Explicitly outstanding

This is a pure policy only. It does not provide:
- authenticated refund APIs, permission/approval matrix, quorum or limits by role/amount;
- MongoDB refund requests, unique tenant-scoped idempotency/provider-event indexes, schema migrations or concurrent reservation serialization;
- transactional refund state + FIN-002 compensating ledger debit + audit + outbox writes;
- provider-specific refund creation, webhook signature verification, replay windows, dispute/chargeback and settlement reconciliation;
- refund receipts, student notifications, Finance workspace or MAC approval/configuration screens;
- replica-set integration tests for concurrent over-refund attempts, provider replay, rollback, ambiguous commit and cross-tenant isolation;
- browser E2E, WCAG 2.2 evaluation, operational metrics or production provider onboarding.

## Core invariants

1. Refund requests reference a captured, tenant-owned payment and its matching original ledger credit.
2. All monetary values are positive integer minor units; currency and exponent must be resolved from versioned PLT-006 registry data.
3. Requested, approved, submitted and settled amounts reserve refundable capacity. Concurrent requests must be serialized by durable database constraints/transactions, not by this in-memory policy.
4. The requester and reviewer are different principals; service authorization and any required quorum remain mandatory.
5. Provider outcomes require trusted-adapter verification; this pure policy does not perform cryptography or call a provider.
6. A successful refund posts one compensating debit to FIN-002 in the same transaction as refund state, audit and outbox.
7. Failed, rejected and cancelled requests do not erase history; retries use new attributable requests and idempotency keys.
8. No card PAN/CVV is stored by ULMS; provider-hosted/tokenized payment rails are required.

## Required next delivery

Implement authenticated APIs, durable reservation/unique indexes, transactional ledger + audit + outbox posting, provider refund adapter/webhook verification, student/Finance workspaces, notification/receipt workflows and replica-set/browser acceptance.
