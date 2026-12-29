# ULMS Automated ROI Calculation and Wallet Settlement

**Status:** Target requirements; not implemented or legally approved by this document  
**Date:** 2026-12-28

## 1. Objective

For agreements that lawfully create a financial return or repayment obligation, ULMS should calculate amounts due from verified source data, maintain a traceable partner payable ledger, initiate authorized payouts to verified destinations and reconcile provider outcomes.

Automation must implement the signed agreement exactly. It must not invent, guarantee or independently alter a return rate.

## 2. Distinguish the financial concepts

- **Revenue:** income earned or recognized under the applicable accounting policy.
- **Collected cash:** funds actually received and settled.
- **Net revenue:** revenue after contractually defined deductions.
- **Distributable proceeds:** amount eligible for allocation after the agreement's waterfall, refunds, taxes, fees, reserves and other permitted deductions.
- **ROI:** measure of gain or loss relative to capital invested; not necessarily the same as a cash distribution.
- **Revenue participation:** contractual share of a defined revenue base.
- **Interest:** contractual cost of debt financing.
- **Principal repayment:** return of borrowed capital, not profit.
- **Dividend:** distribution to equity holders only when lawfully declared and payable.

The system must never label every payment to a partner as ROI.

## 3. Agreement-driven calculation

Calculation is permitted only when a signed, active, approved agreement exists; partner and contracting entity are verified; contribution or loan drawdown is confirmed and reconciled; eligible product/project and revenue sources are identified; formula, currency, period, permitted deductions and caps are versioned; source transactions are settled rather than merely pending; period close and refund/dispute controls pass; and compliance, tax and available-cash checks pass.

### Illustrative revenue-participation formula

For an agreement granting a percentage of eligible distributable proceeds:

**partner share = eligible distributable proceeds × contractual share rate**

Example only:
- Eligible quarterly distributable proceeds: USD 20,000.
- Contractual share rate: 15%.
- Calculated share: USD 3,000.

This is arithmetic illustration, not a proposed rate, offer or expected return. It assumes USD 20,000 has already been calculated under the signed agreement after permitted costs, refunds, taxes and reserves.

### Other agreement types

- Loans: use the signed amortization/interest schedule and actual payment events.
- Equity: record dividends only after valid declaration and entitlement determination.
- Grants, donations and sponsorships: normally no ROI calculation; track use, milestones and benefits.
- Capped revenue participation: enforce aggregate and period caps from the agreement.
- Variable returns: use only approved, deterministic and reproducible contract formulas.

## 4. ROI and performance measures

Partner statements may include original contribution/principal; current-period contractual earnings; cumulative earnings accrued; amounts paid; outstanding contractual payable; principal repaid and outstanding; cumulative cash distributions; cumulative ROI percentage where the contract/accounting treatment supports it; annualized return only where cash-flow timing and methodology are valid and disclosed; payback progress distinguished from profit; remaining contract term and cap headroom.

Where multiple contributions and distributions occur on different dates, use a disclosed cash-flow method such as XIRR rather than a simplistic percentage. Do not calculate a meaningful ROI percentage for a donation, sponsorship, grant or ordinary loan repayment as though it were an equity investment.

## 5. Wallet and payout model

### 5.1 ULMS partner ledger
An internal, double-entry record of contributions, receivables, accrued payables, distributions, reversals, fees, withholding and settlement status. It is not automatically a bank account, deposit account, stored-value facility or e-money wallet.

### 5.2 External payout destination
A verified bank account, mobile-money account or supported payment-provider wallet held with a provider authorized and operational in the relevant corridor.

Store provider tokens/references where available, masked destination details, verification state and beneficiary-change history. Do not store wallet PINs, card security codes, provider passwords or unnecessary payment credentials.

## 6. Automated settlement workflow

1. Close the calculation period and freeze the eligible source snapshot.
2. Load the exact agreement version and partner entitlement.
3. Calculate the contractual amount with deterministic decimal/minor-unit arithmetic.
4. Validate source completeness, currency, caps, tax and permitted deductions.
5. Apply reserve and available-cash policy.
6. Create a payable and immutable calculation record.
7. Run compliance and beneficiary checks.
8. Apply configured maker-checker approval for the relevant risk/amount tier.
9. Submit an idempotent payout instruction to the selected licensed provider.
10. Receive provider status/webhook and verify authenticity.
11. Reconcile provider settlement to payout instruction and bank/provider statement.
12. Post final ledger entries only according to confirmed settlement status.
13. Update partner dashboard and issue a statement/notification.
14. Handle pending, rejected, reversed, returned and disputed payouts through explicit exception queues.

Automation may run without manual intervention for low-risk, policy-compliant payouts after controls are approved. High-value, unusual, first-time, beneficiary-change or flagged payments require additional review. Do not promise every payout can be sent automatically regardless of provider limits, law or available funds.

## 7. Reliability and security controls

- Double-entry accounting; no direct balance mutation.
- Integer minor units or a decimal library with explicit currency precision.
- No floating-point arithmetic for money.
- Currency isolation; never sum currencies without a recorded FX transaction.
- Idempotency keys for payout requests and webhook processing.
- Immutable calculation snapshots and agreement version references.
- Authenticated provider webhooks and replay protection.
- Segregation of duties and maker-checker approvals.
- Step-up authentication for beneficiary changes and privileged actions.
- Cooling-off or independent verification for destination changes.
- Velocity, sanctions, AML, fraud and anomaly checks as required.
- Encryption in transit and at rest; secrets in an approved secret manager.
- Tenant/entity/partner authorization on every read and write.
- Reconciliation and suspense accounts for unknown or mismatched events.
- Reversal entries rather than deletion or mutation of posted history.
- Alerts, bounded retries, dead-letter queues and manual exception resolution.
- Period close, audit logs, backup/restore and disaster-recovery testing.

## 8. Payment-provider strategy

Use a provider abstraction with capability discovery by country, currency, payout type, settlement timing, limits, fees, KYC requirements and supported beneficiary types. Provider choice must be based on current contractual availability and regulatory authorization, not brand familiarity.

Candidate categories include licensed banks and bank transfer rails; licensed mobile-money operators and aggregators; international payment service providers and marketplace payout platforms; and regulated wallet providers where supported.

Provider availability, payout corridors and beneficiary eligibility must be revalidated before launch. A provider that can collect money may not support the required payouts.

## 9. Example partner statement

| Field | Example |
|---|---:|
| Agreement | RP-EXAMPLE-001 |
| Currency | USD |
| Original contribution | 10,000.00 |
| Eligible distributable proceeds | 20,000.00 |
| Contractual share rate | 15% |
| Current-period calculated share | 3,000.00 |
| Previously paid | 0.00 |
| Current payable before applicable withholding | 3,000.00 |

All amounts are illustrative. Actual statements must show calculation period, source snapshot, deductions, tax/withholding, approval, provider transaction reference and final settlement state.

## 10. Failure and exception handling

- Insufficient distributable cash: retain a payable only if agreement and accounting policy permit; otherwise defer accrual and explain.
- Provider rejection: preserve payable, record reason and route for correction.
- Provider timeout: query by idempotency key before retrying to avoid duplicate payout.
- Reversal/return: post compensating entries and reopen payable as appropriate.
- Disputed source revenue: exclude or reserve it according to agreement.
- FX failure: do not silently substitute a rate; require a sourced, timestamped and approved quote.
- Beneficiary change: reverify and apply approval/cooling-off controls.
- Agreement dispute: hold affected calculation/payout under documented authority.

## 11. Acceptance tests

Test formula correctness across agreement types; caps, floors, term boundaries and partial periods; refunds, chargebacks, tax and reserve deductions; multiple currencies and precision; overflow, rounding and invalid input rejection; duplicate source events and payout requests; webhook replay, signature failure and out-of-order events; provider timeout, retry, rejection, return and reversal; beneficiary change and unauthorized payout attempts; tenant/entity isolation; agreement version changes; reconciliation of calculation, payable, payout and provider statement; audit evidence and reproducible statements; and disaster recovery/period-close integrity.

## 12. Production release gates

Do not enable automatic real-money partner payouts until legal classification, licensed-provider contracts, KYC/AML controls, treasury funding, tax treatment, accounting policy, operational ownership, security review and end-to-end reconciliation tests have been approved for each launch jurisdiction.
