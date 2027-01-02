# ACA-007 — Academic progression and standing acceptance contract

**Status:** Planned module acceptance specification; no implementation or completion is claimed.
**Module:** ACA-007 — Academic progression and standing
**Dependencies:** ACA-006 student admission and enrollment; REC-004 academic record management.

## Purpose

Define a governed, reproducible process for evaluating student academic progression and standing against the student's applicable programme, curriculum, academic calendar, published results and institutional progression rules. The server remains authoritative for eligibility and decisions.

## Required workflow

1. Resolve the student and active tenant membership from trusted authenticated context.
2. Select the applicable programme/curriculum version, academic period and effective-dated progression policy.
3. Load only authoritative, published academic results and approved academic-record snapshots; exclude drafts, withdrawn enrolments and unreleased results.
4. Evaluate progression requirements, credit accumulation, prerequisite completion, academic standing thresholds and policy-defined exceptions.
5. Produce an explainable evaluation showing the policy version, source records, calculations, unmet requirements and any manual-review reason.
6. Route exceptional or disputed cases to an authorized reviewer; separate evaluator and approver where policy requires maker-checker control.
7. Record the decision with effective date, actor, reason, policy version and immutable source references.
8. Re-evaluate only through an explicit new evaluation run when source results or policy versions change; preserve prior decisions and their provenance.

## Invariants and security boundaries

- Tenant, student membership, programme registration and record visibility are enforced server-side for every request.
- Client input cannot assert GPA, credits earned, published status, programme eligibility, progression outcome or reviewer authority.
- Only published and approved source results participate in progression evaluation. Corrections to source records trigger a new evaluation; they do not silently rewrite an existing decision.
- Policy versions are immutable once used for a recorded decision. Effective dates and academic-period boundaries are explicit and timezone-safe.
- Calculations are deterministic, versioned and explainable, including grading scale, credit weighting, rounding and missing-data behavior.
- Evaluation requests are idempotent for a stable source snapshot and policy version; concurrent decisions use optimistic concurrency.
- Every manual override is permission-checked, reasoned, attributable and audited. No override may erase the original automated evaluation.
- Audit and outbox evidence are transactionally coupled to persisted decisions.

## Required API and UI behavior

- Authenticated endpoints for eligible student/programme discovery, policy lookup, evaluation preview, evaluation history, reviewer queue, decision/override and decision retrieval.
- Validate request and response identity, policy version, source snapshot and decision state at every boundary.
- Provide distinct states for not eligible, pending results, incomplete records, evaluation ready, review required, approved, rejected, superseded and stale evaluation.
- Expose evidence and unmet requirements without leaking another student's records or cross-tenant information.
- Cancel stale requests when tenant, student, programme or academic period changes.
- Support accessible review queues, filters, decision rationale, keyboard operation and responsive mobile layouts.

## Acceptance gates

- Unit tests for credit totals, weighted calculations, threshold boundaries, prerequisite rules, policy effective dates, missing results, withdrawn enrolments and deterministic replay.
- API integration tests for tenant isolation, student-record authorization, role denial, maker-checker enforcement, idempotency and optimistic concurrency.
- MongoDB replica-set tests for decision/audit/outbox atomicity, concurrent reviewers, rollback and immutable prior decisions.
- Frontend tests for stale-context cancellation, policy/source identity validation, pending-result states, review workflows and history.
- End-to-end acceptance across student, registrar, academic advisor and authorized approver roles, including cross-tenant negative tests.
- Evidence must include exact commit, exact-head CI/security checks and authenticated acceptance before any catalogue status change.

## Explicit non-goals

ACA-007 does not create or publish grades, replace REC-001 through REC-004, perform enrolment, change programme requirements, or autonomously suspend/expel students. Any downstream enrolment restriction or progression action requires a separately authorized workflow and an explicit institutional policy.

## Delivery sequence

1. Define versioned progression-policy and source-snapshot contracts.
2. Implement read-only evaluation against authoritative published academic records.
3. Add explainable results, exception queue and authorized review/decision workflow.
4. Persist immutable decisions with audit/outbox evidence and replica-set tests.
5. Integrate with programme, results and student-record workspaces; validate full role-based journeys.
