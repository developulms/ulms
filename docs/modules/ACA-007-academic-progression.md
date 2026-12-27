# ACA-007 — Academic progression and standing

**Status:** In progress — deterministic policy foundation only.

## Implemented increment
- Validates institutional GPA, completion-rate, incomplete-course and repeated-probation thresholds.
- Evaluates a tenant-bound student progression snapshot and returns good_standing, probation or review_required with machine-readable reasons.
- Advisory only: never automatically suspends a student, blocks registration, changes enrolment or declares graduation eligibility.
- Rejects Proxy-backed inputs before reflection, accessor properties, hidden fields, symbol keys, malformed values and impossible credit totals.
- Returns immutable decisions and does not mutate caller-owned input.

## Acceptance still outstanding
- Tenant-scoped MongoDB Native persistence for policy versions and academic progression snapshots.
- Trusted tenant context, student identity resolution, role/permission checks and authorized policy publication.
- Academic-term calculation, repeat/transfer/withdrawal/incomplete-grade rules and configurable institutional grading models.
- Human review and appeal workflows; no automated adverse student action.
- Authenticated API, frontend academic progress workspace, audit/outbox and integration with transcript, registration and reporting modules.
- Replica-set HTTP integration tests, institutional rule conformance and live acceptance.

## Security boundary
The evaluator is a pure policy component, not an authorization boundary. Callers must derive tenant and student scope from trusted authenticated context and tenant-scoped repositories. Institutional policy changes require explicit authorized publication and audit evidence.
