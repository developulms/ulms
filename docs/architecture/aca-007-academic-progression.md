# ACA-007 — Academic progression and standing

## Scope of this increment

This increment introduces a deterministic, side-effect-free academic standing evaluator. It evaluates a tenant-bound student progression snapshot against explicit institutional thresholds and returns a standing plus machine-readable exception reasons.

## Policy and decision model

- GPA threshold is bounded to the 0–4 scale.
- Completion rate is earned credits divided by attempted credits, with zero attempted credits treated as a neutral 100% rate.
- Incomplete-course thresholds and consecutive-probation escalation thresholds are whole numbers.
- Decisions are `good_standing`, `probation`, or `review_required`.
- Repeated probation can require human review. The evaluator never automatically suspends, blocks registration, changes enrolment, or declares graduation eligibility.
- Invalid policy or snapshot data is rejected; earned credits cannot exceed attempted credits.

## Security and integration boundary

The evaluator requires explicit tenant and student identifiers but is not an authorization boundary. HTTP handlers and repositories must derive tenant scope from trusted authenticated context, verify student/resource access, and never trust a client-supplied tenant identifier. No persistence or cross-tenant query is introduced in this increment.

## Remaining acceptance work

ACA-007 is not complete. Remaining work includes versioned tenant-scoped policy persistence, effective-dated policy publication, authenticated API routes with RBAC/ABAC, trusted tenant/student binding, transactional audit and outbox events, integration with verified academic records and approved results, exception review/appeal workflows, frontend progression workspace, and live MongoDB replica-set tenant-isolation and concurrency tests.

The module catalogue remains at its existing status until those acceptance criteria are met.
