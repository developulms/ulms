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

**Still outstanding:** immutable transcript issuance and academic-record integration; appeals/resits; academic-period GPA/CGPA/classification rules; complete student account provisioning and verified membership-to-student identity administration; and end-to-end reconciliation of all recovered Gradebook phases. Phase 154 adds candidate release/supersession/revocation and student-history endpoints, but they must pass exact-head CI and replica-set acceptance before being treated as merged operational capabilities.

The Gradebook module remains incomplete. Do not mark the module complete until all governance, student-facing and transcript workflows have real replica-set acceptance and UI evidence.



## Institutional result release lifecycle — Phase 154 (merged and CI-verified)

The institutional release API now uses an append-only event ledger plus a versioned current-state projection. The Gradebook routes are:

- `POST /academic/gradebook/offerings/:courseOfferingId/results/snapshots/:snapshotId/release` — create a `RELEASE` decision.
- `POST /academic/gradebook/offerings/:courseOfferingId/results/snapshots/:snapshotId/supersede` — create a `SUPERSEDE` decision for a replacement immutable snapshot.
- `POST /academic/gradebook/offerings/:courseOfferingId/results/snapshots/:snapshotId/revoke` — create a `REVOKE` decision targeting the exact current snapshot.
- `GET /academic/gradebook/offerings/:courseOfferingId/results/released` — read the effective release state and verified immutable snapshot.
- `GET /academic/gradebook/offerings/:courseOfferingId/results/release-history?cursor=:releaseEventId` — read linked, cursor-paginated append-only decision events.
- `POST /academic/gradebook/students/:studentResourceId/identity-links` and `/identity-links/revoke` — create or revoke an explicit account-to-student-record link.
- `GET /academic/gradebook/me/released-result-history?cursor=:snapshotId` — return only the authenticated student's currently released results.

Every decision requires a bounded reason and UUID idempotency key. The server verifies the immutable snapshot hash, blocks creator self-approval, rechecks the active offering and active roster in a MongoDB transaction, and requires exactly one unique active student identity link and active student membership for every enrollment before release. It verifies all linked student records belong to the same tenant. The event stores the predecessor event ID and a SHA-256 integrity hash over canonical event fields; the current-state projection uses optimistic version matching. State, append-only event and transactional outbox event commit together. An idempotency retry with the same request returns the original event; reuse of a key for a different request is rejected.

The student self-service route verifies an active student tenant membership and one unambiguous active identity link, then returns only that student's rows from snapshots whose exact source hash matches the current `RELEASED` state. A revoked or superseded snapshot is not presented as a current result. The client cannot submit a student resource identifier to the self-service route.

Migration 0026 creates strict tenant-scoped event, state and identity-link collections, unique idempotency and active-link indexes, and bounded history indexes. The Gradebook workspace now loads and validates the effective release state and append-only history, supports release/supersede/revoke confirmation with idempotency keys, and pages older history. The UI displays no student-facing result data from draft, superseded or revoked snapshots.

**Verification boundary:** this candidate still requires exact-head CI, CodeQL, dependency/governance checks and replica-set HTTP acceptance before merge. Student identity-link administration UI, transcript issuance, appeals/resits, cross-offering GPA/CGPA and full enrollment/student lifecycle remain incomplete. Gradebook must not be marked complete.


## Student account-to-record identity-link administration — Phase 156 candidate

- `GET /academic/gradebook/offerings/:courseOfferingId/student-account-links` exposes a bounded, audited status projection for the active roster under `academic.records.student-identity.read`.
- Status is one of ACTIVE, INVALID, UNLINKED or STUDENT_RECORD_MISSING. The API revalidates the active student membership for every active link and does not expose unrelated personal data or tenant IDs.
- Gradebook Roster UI now supports linking the exact identity-provider subject ID and revoking a link with a required reason. The server independently verifies the same-tenant active student membership and one-to-one uniqueness.
- Frontend contract and workspace tests plus replica-set HTTP coverage exercise active/unlinked/invalid states, permission and tenant isolation, reasoned revocation and relinking.
- This remains a focused identity-link administration increment. Admissions/enrollment provisioning, transcript issuance, appeals/resits and cross-offering GPA/CGPA remain incomplete; exact-head CI and security checks are required before merge.
