# FIN-005 — Scholarships, sponsorships and waivers

## Implemented increment

Adds a versioned immutable proposal policy for scholarships, sponsorships and fee waivers. Proposals reference a learner, programme, funding source and eligibility rule; require a currency, bounded fixed minor-unit or percentage value, effective dates and rationale; and begin in draft status only. Optional caps and non-stacking groups support institution-defined award controls.

A separate approval-evidence validator requires distinct requester and approver identities plus authorization and audit references. It intentionally does not grant permissions or treat a supplied reference as proof that the referenced authorization/audit record exists.

## Financial and governance boundaries

Award proposal values are not ledger postings. The service must evaluate eligibility against authoritative student/programme/fee data, resolve stacking and cap rules, enforce tenant and role context, and obtain an independent authorized approval before application. Currency and minor-unit precision must match the underlying FIN-001/FIN-002 charge and account.

## Acceptance still outstanding

- Tenant-scoped award, eligibility, funding allocation and approval collections with MongoDB Native indexes/validators.
- Rule evaluation against enrolment, academic standing, cohort, programme, sponsor restrictions and available funding.
- Trusted IAM-004 authorization, MFA/privileged approval policy, segregation of duties and audit/outbox.
- Atomic application to FIN-002 ledger, reversals, expiry, suspension and renewal.
- Budget reservation, disbursement/sponsor settlement and reconciliation.
- Responsive finance and student award workspaces, accessible award statements and notifications.
- Cross-tenant, duplicate/concurrency, replica-set, authenticated HTTP and browser E2E acceptance.

FIN-005 remains **In progress**, not complete. This increment validates proposal and approval metadata only; it does not decide eligibility, authorize approval, reserve funding or post an account credit.
