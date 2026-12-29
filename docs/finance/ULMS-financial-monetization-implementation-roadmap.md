# ULMS Financial Monetization Implementation Roadmap

**Status:** Proposed delivery sequence; not a claim of implementation completion  
**Date:** 2026-12-28

## 1. Delivery rule

Deliver the financial platform in independently testable vertical slices. Reconcile every task with the canonical 91-module catalogue and current repository status before assigning module IDs or changing module completion labels. Do not invent module IDs or mark modules complete based only on this roadmap.

## 2. Workstreams

### A. Research, legal and financial foundations
- Complete global monetization benchmark research with dated primary sources.
- Validate customer segments, procurement and regional willingness to pay.
- Build product-level cost and unit-economics models.
- Map contracting entities, restricted funds and commercial funds.
- Obtain Uganda and target-market legal, tax, accounting and payments review.
- Define financial authority matrix and accounting policies.

**Exit gate:** approved research dossier, legal classification, financial assumptions and entity/fund-separation map.

### B. Product catalogue, pricing and entitlements
- Versioned products, plans, regional price books and contract overrides.
- Entitlement and quota service.
- Trials, discounts, sponsored access and renewals.
- Customer-facing pricing disclosure and admin workflows.
- Contract migration and grandfathering tests.

**Exit gate:** end-to-end subscription and entitlement lifecycle with audit evidence.

### C. Usage, billing and collections
- Durable usage events and metering.
- Deterministic rating and invoice generation.
- Tax and currency policy integration.
- Collection provider adapters and webhook verification.
- Refunds, disputes, chargebacks and dunning.
- Reconciliation and customer statements.

**Exit gate:** invoice-to-cash and refund lifecycle reconciles to accounting.

### D. Partner and support package management
- Partner onboarding and verification.
- Package classification and agreement templates.
- Contribution receipt and restricted-fund allocation.
- Grant milestone and sponsor deliverable tracking.
- Partner portal and impact statements.

**Exit gate:** signed agreement to reconciled contribution and partner reporting.

### E. Accounting and financial controls
- Chart of accounts and double-entry ledger.
- Subledgers and journal posting.
- Approval workflows and segregation of duties.
- Period close, adjustments and audit exports.
- Treasury and reserve management.

**Exit gate:** balanced, reproducible ledger and independently reviewed reconciliation.

### F. Revenue sharing, ROI and payouts
- Agreement versioning and deterministic formula engine.
- Eligible proceeds calculation and reserve waterfall.
- Partner payable schedule and statements.
- Verified payout destination registry.
- Provider payout adapters and idempotent orchestration.
- Webhooks, reconciliation, reversals and exception queues.

**Exit gate:** sandbox and controlled production payout tests with zero duplicate settlement and full ledger traceability; legal/provider approvals in place.

### G. MAC/MAD, analytics and operations
- MAC provider, currency, fee, limit and approval configuration.
- MAD financial metrics and exception monitoring.
- Fraud, anomaly and compliance alerting.
- Operational runbooks, backup/restore and disaster recovery.
- Audit and access reviews.

**Exit gate:** production operations and incident recovery demonstrated.

## 3. Recommended sequencing

1. Research and legal/fund-separation foundation.
2. Product catalogue, pricing and entitlements.
3. Accounting ledger and financial controls (build early, not as an afterthought).
4. Usage metering, billing and collections.
5. Partner packages and contribution management.
6. Revenue allocation and ROI calculation.
7. Payout integration and reconciliation.
8. MAC/MAD reporting and operational hardening.
9. Market-by-market launch after legal and provider readiness.

Work may proceed in parallel where dependencies permit, but real-money payout launch is blocked until legal, accounting, security and operational gates pass.

## 4. Testing strategy

- Unit tests for pricing, metering, tax adapters, rounding and formulas.
- Property-based tests for monetary invariants and allocation totals.
- Contract tests for every provider adapter.
- Integration tests against replica-set MongoDB and transactional outbox.
- Security tests for tenant/entity isolation, privilege escalation and webhook spoofing.
- End-to-end tests for subscription, invoice, payment, refund, partner contribution, ROI and payout.
- Failure injection for provider outage, duplicate webhooks, retries, reversals and queue recovery.
- Reconciliation tests across source events, journal entries, provider statements and partner statements.
- Load and resilience tests for billing cycles and payout batches.
- Backup/restore and period-close recovery tests.

## 5. Launch gates

No real-money commercial launch until legal entity and contracting authority are confirmed; terms, pricing and consumer disclosures are approved; tax/accounting treatment is approved; licensed payment provider contracts and supported corridors are confirmed; KYC/AML and sanctions controls are operational where required; ledger, reconciliation and refund workflows pass; security review and incident runbooks pass; partner agreements and public financial promotions are legally approved; treasury funding and payout controls are tested; and support, dispute and complaint handling is staffed.

## 6. Status reporting

Report each workstream as **Not started / In progress / Blocked / Ready for acceptance / Accepted** with links to code, tests, legal approvals and operational evidence. Distinguish design documentation, partial implementation, sandbox validation and production acceptance. Never label the entire ULMS financial ecosystem activated based on planning documents alone.
