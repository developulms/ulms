# Gradebook independent moderation and returned-work lifecycle — Phase 145

**Status:** merged in PR #295 (2026-12-12); API, frontend workflow, immutable history, tests and this phase record are present on `main`.

## Scope

Operationalize the existing moderation workspace with real, tenant-scoped API operations for independent approval/return, immutable decision history and controlled reopening. Grading schemes, calculation and publication are deliberately separate.

## Frontend

- Enables the Moderation tab only after its API is available.
- Shows submitted assessments awaiting review, with explicit approve and return actions.
- Requires a 10–2000 character reason for return; approval may include an optional note.
- Validates all moderation responses and refreshes the assessment register.
- Shows approved and returned states separately.
- Allows the original submitter to request reopening of returned work with a 10–2000 character reason.
- Loads and validates immutable decision history before display, including approval, return and reopen events.
- Displays authorization, stale-version, invalid-response and API failures without optimistic lifecycle mutation.

## API and integrity

- POST /academic/gradebook/offerings/:courseOfferingId/assessments/:assessmentId/moderate
- GET /academic/gradebook/offerings/:courseOfferingId/assessments/:assessmentId/moderation-history
- POST /academic/gradebook/offerings/:courseOfferingId/assessments/:assessmentId/reopen
- Independent moderation requires academic.gradebook.assessment.moderate and rejects the original submitter as reviewer.
- Moderation requires a submitted assessment and the current expectedUpdatedAt version. A return decision requires a reason; the assessment state and append-only history record are written in one MongoDB transaction with the corresponding outbox event.
- Reopening requires academic.gradebook.assessment.reopen, a rejected assessment, the original submitter and a reason. The transaction moves rejected → open, clears prior submission/moderation fields, appends immutable history and emits the outbox event. The existing score-write guard and open-state checks control subsequent corrections.
- History records are tenant-scoped, strict-schema validated and indexed. The API exposes no tenant identifier in the response.

## Verification

- Service tests cover submitter/reviewer separation, required reasons, stale versions, approval, return, reopening, permission boundaries and outbox rollback.
- Migration tests cover strict schema, index creation and migration ordering.
- Replica-set HTTP integration covers cross-tenant denial, self-moderation rejection, return, original-submitter reopening, score correction, resubmission, independent approval and the complete three-event history.
- Frontend contract tests validate tenant-safe history projections and the UI workflow tests verify gating, request payloads and history display.
- PR #295 was merged after its required checks. Its service, migration, replica-set HTTP integration and frontend contract tests cover the independent review lifecycle.

## Remaining Gradebook scope

At the time of this phase, grading schemes and result publication were separate follow-ups. They were subsequently delivered through PR #299 (assessment publication and weighted calculation), PR #307 (active grading-scheme mapping), and later immutable snapshot, institutional release and student self-service history increments documented in `docs/academic/gradebook-workspace.md`. Transcript issuance, appeals/resits, cross-offering GPA/CGPA, enrolment lifecycle coordination and full recovered frontend parity remain outstanding. This phase does not mark LRN-005 or Gradebook complete.
