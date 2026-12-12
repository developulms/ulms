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

## Current Gradebook API and implementation boundary — 2026-12-12

The API has since expanded beyond the original assessment foundation. Current routes include:

- `GET /academic/gradebook/offerings`
- `GET /academic/gradebook/offerings/:courseOfferingId/enrollments`
- `GET /academic/gradebook/offerings/:courseOfferingId/enrollment-identities`
- `GET /academic/gradebook/offerings/:courseOfferingId/assessments`
- `POST /academic/gradebook/offerings/:courseOfferingId/assessments`
- `POST /academic/gradebook/offerings/:courseOfferingId/assessments/:assessmentId/open`
- `PUT /academic/gradebook/offerings/:courseOfferingId/assessments/:assessmentId/entries/:enrollmentId`
- `POST /academic/gradebook/offerings/:courseOfferingId/assessments/:assessmentId/submit`
- `POST /academic/gradebook/offerings/:courseOfferingId/assessments/:assessmentId/moderate`
- `POST /academic/gradebook/offerings/:courseOfferingId/assessments/:assessmentId/reopen`
- `GET /academic/gradebook/offerings/:courseOfferingId/assessments/:assessmentId/moderation-history`
- `POST /academic/gradebook/offerings/:courseOfferingId/assessments/:assessmentId/publish`
- `GET /academic/gradebook/offerings/:courseOfferingId/results`
- `GET /academic/gradebook/offerings/:courseOfferingId/grading-schemes`
- `POST /academic/gradebook/offerings/:courseOfferingId/grading-schemes`
- `POST /academic/gradebook/offerings/:courseOfferingId/grading-schemes/:gradingSchemeId/activate`
- `POST /academic/gradebook/offerings/:courseOfferingId/grading-schemes/:gradingSchemeId/retire`
- `POST /academic/gradebook/offerings/:courseOfferingId/results/snapshots`
- `GET /academic/gradebook/offerings/:courseOfferingId/results/snapshots?cursor=:snapshotId`

Weighted results use only published assessments, exact 100% weight coverage, complete trusted active-roster score coverage and bounded reads. An active course-offering scheme maps percentages to grade/grade-point; without an active scheme the result remains percentage-only. Snapshot creation freezes the exact source result, scheme provenance and actor/time; history is cursor-paginated and SHA-256 integrity-verified. Snapshot writes and outbox evidence are transactional; no edit/delete route exists.

**Still outstanding:** institutional release/supersession/revocation governance and its hash-chained ledger; student released-result history/self-service and verified identity binding; immutable transcript issuance and academic-record integration; appeals/resits and academic-period GPA/CGPA/classification rules; end-to-end reconciliation of all recovered Gradebook phases. These are separate workflows and must not be implied by the course-level snapshot.

The Gradebook module remains incomplete. Do not mark the module complete until all governance, student-facing and transcript workflows have real replica-set acceptance and UI evidence.

