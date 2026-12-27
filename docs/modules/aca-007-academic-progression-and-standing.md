# ACA-007 — Academic progression and standing

**Status:** In progress — deterministic policy evaluator foundation only.  
**Dependencies:** ACA-006 (admission/enrollment), REC-004 (verified academic records).

## Scope

Evaluate institution-configured progression and academic-standing criteria from authorized academic records, expose reasons for exceptions, and route consequential decisions through approved registrar/faculty workflows.

## Delivered in this increment

A pure `evaluateAcademicProgression` policy evaluator accepts a versioned threshold policy and a supplied academic snapshot. It validates GPA scale/range, credits, outstanding credits, completed terms and evidence flags. It returns:
- `eligible` only when all configured criteria are met and no review blocker exists;
- `not_eligible` with each unmet criterion identified;
- `review_required` for pending grades, an active appeal or unresolved transfer credit;
- `invalid_input` for malformed or out-of-range data.

This is an advisory evaluation only. It does not change enrolment, publish official standing, resolve appeals, calculate institution-specific GPA, or replace registrar authority. The caller must enforce tenant and record scope and use verified, authorized source records.

## Additional security hardening — 2026-12-27

Development-repository PR #1189 merged as 770fb7be0dc6d87e7bc2f45efa0a8103c3b4e99c. The canonical evaluator now snapshots exact own enumerable data properties, rejects Proxy objects before reflection, rejects accessors/hidden/symbol/unsupported-prototype records, and freezes decision results. This is input-boundary hardening only; it does not change institutional eligibility rules or make the module complete.

## Remaining implementation

1. Institutional policy authoring, effective dates, versioning and approval workflow.
2. Programme-specific rule composition, credit systems, grading scales, retakes, transfer-credit equivalencies and exceptions.
3. Verified transcript/result inputs with provenance, completeness and correction/appeal holds.
4. Tenant-scoped API and policy persistence with authorization and audit/outbox.
5. Explainable decision record: policy version, source snapshot, criteria, timestamp and reviewer.
6. Registrar/faculty review, override justification, appeal and correction workflow.
7. Student-facing standing explanation and accessible staff review workspace.
8. Progression event integration with enrollment, course registration, fees/holds and graduation eligibility.
9. Replica-set integration tests for tenant isolation, concurrent policy versions, rollback, audit/outbox and idempotent recalculation.
10. Institution-approved fairness, privacy, accessibility and retention review.

## Acceptance gates

- Policy is institution-configurable, versioned and effective-dated; no global GPA or credit assumptions are hard-coded.
- Pending grades, appeals and unresolved transfer credits block automatic positive decisions.
- Each result is reproducible from its policy version and source snapshot.
- Human review and appeal remain available for consequential outcomes.
- All reads/writes are tenant-scoped and attributable.
- Recalculation is idempotent and emits durable events transactionally.
- Student-facing explanations identify policy criteria without exposing restricted peer or staff data.
- Browser, API and replica-set acceptance suites pass.

## Research alignment

Use Edu-API for academic enterprise data exchange where appropriate; use CLR/Open Badges for portable achievement records where the institution adopts them. Standards are interoperability targets, not a claim of conformance.

References: https://www.1edtech.org/standards/edu-api ; https://www.1edtech.org/standards/details
