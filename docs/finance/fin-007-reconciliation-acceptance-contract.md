# FIN-007 — Finance reconciliation and reporting acceptance contract

**Status:** Planned module acceptance specification; no implementation or completion is claimed.
**Module:** FIN-007 — Finance reconciliation and reporting
**Dependencies:** FIN-002 student billing and account ledger; FIN-003 payment processing; FIN-006 refunds and financial adjustments.

## Purpose

Provide an institution- and tenant-scoped reconciliation workflow that explains the relationship between authoritative ledger entries, payment-provider settlement records, refunds, adjustments and finance reports. Reconciliation is a controlled financial operation, not a client-side arithmetic exercise.

## Required workflow

1. Select an authorized tenant, legal entity/account, currency and closed or bounded accounting period.
2. Import or retrieve provider settlement statements through an approved integration adapter. Preserve the original source reference, ingestion timestamp, provider identity and content integrity metadata.
3. Match settlement lines to payment attempts, receipts, refunds and ledger postings using stable provider references and explicit matching rules.
4. Classify unmatched, duplicated, partially settled, reversed, disputed and amount/currency-mismatched items without silently discarding them.
5. Produce a preview containing matched items, exceptions, totals by currency and source, and the exact ledger/settlement references included.
6. Require an authorized reviewer to approve a reconciliation batch. Approval must be separate from preparation when policy requires maker-checker separation.
7. Persist the approved result and immutable audit evidence; corrections must create a new version or adjustment rather than rewriting a previously approved reconciliation.
8. Export a tenant-scoped, permission-checked report with pagination and stable report identity.

## Invariants and security boundaries

- Tenant, institution, legal entity, account, currency and period scope are derived from trusted authenticated server context and authorized resource selection; never trust client-supplied ownership.
- Monetary values use integer minor units with an explicit ISO currency. Never aggregate different currencies into one total without a documented, versioned conversion source and rate timestamp.
- Matching is deterministic, explainable and idempotent. Provider references and source-line identities must be unique within their documented provider/account scope.
- A retry cannot duplicate ledger postings, settlements, refunds or reconciliation decisions.
- The reconciliation workflow must not create or alter source payment-provider transactions. Any ledger correction is a separately authorized, audited adjustment.
- Preparation, approval, rejection, reopening and export are permission-checked and attributable. Enforce maker-checker rules server-side.
- Persist audit/outbox evidence transactionally with state changes. Protect approved snapshots from silent mutation.
- Do not expose secrets, full payment credentials or unnecessary personal data in reports, logs or audit payloads.

## Required API and UI behavior

- Authenticated endpoints for period/account discovery, statement ingestion/status, reconciliation preview, exception resolution, approval/rejection, approved-batch retrieval and report export.
- Validate every request and response at the boundary; reject unknown ownership and client-controlled ledger/posting fields.
- Provide loading, empty, stale, partial, validation, unauthorized, forbidden, conflict, retryable failure and terminal failure states.
- Preserve filters and selected scope safely across pagination; cancel stale requests on tenant/account/period changes.
- Provide accessible exception tables, clear currency labels, review summaries, explicit approval confirmation and export status.
- Never present a preview as an approved or posted reconciliation.

## Acceptance gates

- Unit tests for deterministic matching, duplicate detection, partial settlement, reversal, refund, currency mismatch and rounding boundaries.
- API integration tests for tenant isolation, role/permission denial, maker-checker enforcement, idempotency, optimistic concurrency and audit/outbox atomicity.
- MongoDB replica-set tests for transactional approval, rollback, concurrent reviewers and immutable approved snapshots.
- Provider-adapter contract tests using synthetic fixtures; no production payment credentials or live settlement mutation in tests.
- Frontend tests for stale-context cancellation, response identity validation, exception handling, pagination and explicit preview-versus-approved states.
- End-to-end acceptance across finance preparer, finance approver and read-only auditor roles, including cross-tenant negative cases.
- Documentation must link exact commits, exact-head CI/security checks and acceptance evidence before roadmap status changes.

## Explicit non-goals

This module does not replace FIN-002's authoritative student ledger, FIN-003's payment orchestration, FIN-004's receipts, FIN-005's scholarship/waiver decisions or FIN-006's refund/adjustment authorization. It does not claim accounting-standard compliance, tax calculation, bank connectivity or automated posting until those capabilities have separately reviewed requirements and verified implementations.

## Delivery sequence

1. Establish read-only source adapters and normalized settlement contracts.
2. Deliver deterministic preview and exception classification.
3. Add reviewer workflow and transactional approval/audit/outbox persistence.
4. Add report/export, operational monitoring and replica-set acceptance.
5. Reconcile this contract against the canonical 91-module catalogue and both repository implementations before marking FIN-007 in progress or complete.
