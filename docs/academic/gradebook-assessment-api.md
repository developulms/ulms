# Gradebook assessment API foundation

**Status:** Initial API slice implemented on the current MongoDB-native platform foundation. This is not completion of the full Gradebook module.

## Implemented

- Tenant-scoped assessment listing and draft creation for course offerings.
- Server-derived tenant and actor identity; request-supplied tenant identifiers are not accepted as ownership.
- Permission checks for read, create and open actions.
- Every operation first resolves an active, tenant-owned course offering; fabricated, missing, inactive and cross-tenant offering references are rejected.
- Assessment name, description, score, due-date and weight validation.
- Per-course assessment count limit and aggregate 100% weight budget.
- Transactional draft creation and opening with transactional outbox events.
- Guarded assessment submission after verifying one valid saved draft score for every active enrollment (bounded to 200); the submission transition and outbox event commit together and freeze subsequent score writes.
- Independent approval/return moderation with a distinct permission, mandatory reviewer separation from the submitter, optimistic assessment version checking and a required 10–2000 character return reason.
- Append-only, tenant-scoped moderation history for approval, return and reopening decisions; each transition and its outbox event commit in one MongoDB transaction.
- Controlled reopening of returned work only by its original submitter with a separate permission, required reason and current assessment version. Reopening clears the prior submission/moderation fields, preserves immutable history and re-enables draft score correction.
- Optimistic state transition from draft to open.
- Strict MongoDB collection validation and tenant/course indexes in migration 0018.

## Course-offering prerequisite

Gradebook requires a persisted active record in `academic_course_offerings`. Forward migration 0019 creates the strict tenant-scoped reference contract and indexes. The course-offering lifecycle and its user-facing administration are still a separate pending domain; Gradebook does not create placeholder offerings.

## API

- `GET /academic/gradebook/offerings/:courseOfferingId/assessments`
- `POST /academic/gradebook/offerings/:courseOfferingId/assessments`
- `POST /academic/gradebook/offerings/:courseOfferingId/assessments/:assessmentId/open`
- `POST /academic/gradebook/offerings/:courseOfferingId/assessments/:assessmentId/submit`
- `POST /academic/gradebook/offerings/:courseOfferingId/assessments/:assessmentId/moderate`
- `POST /academic/gradebook/offerings/:courseOfferingId/assessments/:assessmentId/reopen`
- `GET /academic/gradebook/offerings/:courseOfferingId/assessments/:assessmentId/moderation-history`

Required permissions include `academic.gradebook.read`, `academic.gradebook.assessment.create`, `academic.gradebook.assessment.open`, `academic.gradebook.assessment.submit`, `academic.gradebook.assessment.moderate`, `academic.gradebook.assessment.reopen`, `academic.gradebook.score.read` and `academic.gradebook.score.write`.

## Acceptance evidence

Service tests cover tenant isolation, weight-budget enforcement, opening only at exactly 100% total weight, and outbox event emission. Migration tests cover strict schema validation, forward registration and indexes. CI must pass before this slice is merged.

## Remaining Gradebook port

Independent moderation approval/return, immutable moderation history, controlled returned-work reopening, bounded weighted result calculation, versioned course-offering grading-scheme management and active-scheme grade/grade-point mapping are implemented. Immutable result snapshots, institutional result publication/release/supersession/revocation history, certified transcript lifecycle, full student historical-grade presentation and full recovered frontend parity remain outstanding. Do not mark the Gradebook module complete until the full lifecycle and real replica-set HTTP acceptance tests pass.


## Active grading scheme mapping in weighted results

`GET /academic/gradebook/offerings/:courseOfferingId/results` returns the active course-offering scheme as `{ gradingSchemeId, version, name, bands }`, or `null` when no scheme is active. Each result item contains `enrollmentId` and `weightedPercentage`, plus `grade` and `gradePoint` only when a valid active scheme is present. The API validates the active scheme before mapping, and the calculation event records the scheme ID/version. This endpoint remains a live preview and does not create an immutable official result snapshot or release results to students.
