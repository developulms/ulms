# ULMS Financial Platform Architecture and Controls

**Status:** Target architecture and requirements; implementation status must be verified separately  
**Date:** 2026-12-28

## 1. Architecture objective

Provide a tenant-aware, multi-entity, multi-currency financial platform for ULMS subscriptions, licensing, usage billing, commerce, grants, sponsorships and approved partner financing. Integrate with existing ULMS security, API, MongoDB, worker, event/outbox, MAC and MAD foundations without bypassing controls.

## 2. Bounded capabilities

1. Product catalogue and versioned price books.
2. Entitlements, quotas and subscription lifecycle.
3. Immutable usage metering for AI, API, storage, messaging and other billable consumption.
4. Deterministic rating, billing, invoicing and proration.
5. Collections, provider callbacks, retries, refunds, disputes and chargebacks.
6. Partner management, verification, agreements and restricted funding.
7. Contractual revenue allocation and marketplace splits.
8. Agreement-specific ROI and repayment calculations.
9. Double-entry accounting and subledgers.
10. Wallet/destination registry and verified external beneficiary references.
11. Payout orchestration, idempotency, status transitions and reconciliation.
12. Financial reporting, unit economics, forecasts and audit exports.
13. Compliance, tax status, approvals and retention policies.

## 3. Logical flow

**Product events / usage / contracts → validated financial events → rating and billing → collections and settlement → accounting ledger → allocation and partner payables → payout orchestration → provider reconciliation → partner statements and MAD analytics.**

Each transition needs an explicit owner, schema, authorization policy, idempotency strategy, audit event and failure state.

## 4. Data and tenancy

Every financial record must be scoped by legal entity; tenant or institutional customer where applicable; product/service and project; currency; partner/customer; contract/agreement version; accounting period; source event and provider reference.

Use MongoDB-native persistence consistent with ULMS architecture: tenant-scoped repositories, versioned migrations, replica-set transaction boundaries where required, transactional outbox and controlled indexes. Do not use direct database access from WordPress, client applications or external partners.

Financial identifiers must be stable and non-sensitive. Provider credentials belong in a secrets/credential broker, never ordinary financial documents or logs.

## 5. Accounting model

Use double-entry accounting with a chart of accounts approved by finance professionals for each legal entity and jurisdiction. Distinguish cash and provider clearing; accounts receivable; deferred/unearned revenue; recognized revenue by stream; taxes payable/receivable; refund and chargeback liabilities; provider fees; restricted grant balances; partner contribution and financing liabilities/equity classifications; partner earnings payable; principal repayment payable; reserves and suspense accounts.

The final chart and recognition rules require professional accounting review. Do not infer accounting treatment solely from product labels.

## 6. Event and ledger integrity

- Financial source events are append-only.
- Stable idempotency keys prevent duplicate event ingestion.
- Posted journal entries are immutable; corrections use reversing/adjusting entries.
- Every journal entry balances per currency.
- Every allocation traces to its source event and agreement formula version.
- Period-close snapshots are reproducible.
- Outbox publication and ledger posting are transactionally coordinated.
- External provider events are authenticated, deduplicated and reconciled.
- Unmatched or ambiguous records enter suspense/exception workflows, not guessed matches.

The existing FIN-007 reconciliation matching policy is a read-only deterministic preview foundation only. It does not provide provider ingestion, batch persistence, approval or ledger posting. See [FIN-007 policy](fin-007-reconciliation-matching-policy.md).

## 7. Security and permissions

Enforce authenticated principal, tenant, legal-entity and role/attribute authorization. Use least privilege for financial operators and provider adapters. Separate finance preparation, approval, payout execution and reconciliation roles. Require step-up authentication for high-risk actions and maker-checker approvals for sensitive changes. Restrict partner access to their own agreements, statements and masked destinations. Do not expose student records or academic data to financial partners. Encrypt sensitive data, minimize retention, record privileged reads/exports/approvals/beneficiary changes, and apply rate limits and fraud controls.

## 8. MAC and MAD integration

**MAC** owns privileged configuration workflows: legal-entity registry, provider registry, capability discovery, credential references, tax/fee policy configuration, approval policy, payout limits, access control and emergency suspension. MAC must never expose raw provider secrets to ordinary users.

**MAD** provides operational and financial visibility: billing status, collection and settlement health, revenue by stream, margins, outstanding receivables/payables, reconciliation exceptions, payout failures, provider latency, risk alerts and close status. Metrics must be governed, tenant-aware and privacy-safe.

Dashboards distinguish forecast from actual, recognized revenue from cash, and accrued payables from settled payments.

## 9. External integration contracts

Define versioned provider interfaces for payment collection; refunds and disputes; settlement statements; payout initiation and status lookup; beneficiary validation; FX quotes and execution where supported; and tax calculation/reporting where appropriate.

Adapters publish capability metadata: countries, currencies, methods, limits, fees, timing, KYC rules, webhook support and operational status. Provider-specific logic must not leak into core ledger calculations.

## 10. Operational requirements

Structured audit and correlation IDs; metrics, tracing and alerting; bounded queue retries and dead-letter handling; provider outage and reconciliation runbooks; daily settlement reconciliation and controlled period close; backup, point-in-time recovery and tested restore; approved disaster-recovery objectives; data retention, deletion and legal-hold policies; and independent security/accounting reviews before real-money launch.

## 11. Non-goals and legal boundary

An internal ledger is not a custodial bank account or e-money wallet. The architecture must not imply authority to accept deposits, hold customer funds, issue stored value, operate a payment system or provide investment services. Use appropriately licensed partners and obtain jurisdiction-specific advice and authorization where required.

## 12. Delivery acceptance

A capability is accepted only when API, worker, persistence, UI, audit, security, provider sandbox/production evidence, reconciliation, failure recovery, documentation and end-to-end tests pass. A schema or UI alone is not a completed financial module.
