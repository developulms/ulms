# Gradebook assessment API foundation

**Status:** Initial API slice implemented on the current MongoDB-native platform foundation. This is not completion of the full Gradebook module.

## Implemented

- Tenant-scoped assessment listing and draft creation for course offerings.
- Server-derived tenant and actor identity; request-supplied tenant identifiers are not accepted as ownership.
- Permission checks for read, create and open actions.\n- Every operation first resolves an active, tenant-owned course offering; fabricated, missing, inactive and cross-tenant offering references are rejected.
- Assessment name, description, score, due-date and weight validation.
- Per-course assessment count limit and aggregate 100% weight budget.
- Transactional draft creation and opening with transactional outbox events.
- Guarded assessment submission after verifying one valid saved draft score for every active enrollment (bounded to 200); the submission transition and outbox event commit together and freeze subsequent score writes.
- Optimistic state transition from draft to open.
- Strict MongoDB collection validation and tenant/course indexes in migration 0018.

## Course-offering prerequisite\n\nGradebook requires a persisted active record in `academic_course_offerings`. Forward migration 0019 creates the strict tenant-scoped reference contract and indexes. The course-offering lifecycle and its user-facing administration are still a separate pending domain; Gradebook does not create placeholder offerings.\n\n## API

- `GET /academic/gradebook/offerings/:courseOfferingId/assessments`
- `POST /academic/gradebook/offerings/:courseOfferingId/assessments`
- `POST /academic/gradebook/offerings/:courseOfferingId/assessments/:assessmentId/open`
- `POST /academic/gradebook/offerings/:courseOfferingId/assessments/:assessmentId/submit`

Required permissions include `academic.gradebook.read`, `academic.gradebook.assessment.create`, `academic.gradebook.assessment.open`, `academic.gradebook.assessment.submit`, `academic.gradebook.score.read` and `academic.gradebook.score.write`.

## Acceptance evidence

Service tests cover tenant isolation, weight-budget enforcement, opening only at exactly 100% total weight, and outbox event emission. Migration tests cover strict schema validation, forward registration and indexes. CI must pass before this slice is merged.

## Remaining Gradebook port

This slice does not yet implement independent moderation decisions, rejected-work reopening, grading schemes, immutable result snapshots, result publication/release history, student self-service results or the recovered frontend workspaces. Those remain explicit requirements from the recovered repository and must be implemented against current tenant-context, authorization, transaction and outbox boundaries. Do not mark the Gradebook module complete until the full lifecycle and real replica-set HTTP acceptance tests pass.
