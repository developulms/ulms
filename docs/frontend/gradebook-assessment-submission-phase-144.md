# Gradebook guarded assessment submission — Phase 144

**Status:** merged in PR #293 (2026-12-12); API, frontend workflow, integration coverage and this phase record are present on `main`.

## Scope

Connect the existing Gradebook moderation workspace to a real server-side assessment submission operation. This increment does not implement reviewer decisions or student publication.

## Frontend behavior

- An assessment in the open state exposes an explicit Submit for moderation action.
- The user confirms that submission will lock saved draft scores.
- The frontend submits to the authenticated tenant-scoped API and validates the returned assessment ID, submitted state, count and timestamp.
- On success, the assessment register is reloaded and the submitted assessment is shown as awaiting independent moderation.
- Authorization, incomplete-score, stale-state and API failures are surfaced without optimistic local state changes.

## API and integrity

- Added `POST /academic/gradebook/offerings/:courseOfferingId/assessments/:assessmentId/submit`.
- Requires the separate `academic.gradebook.assessment.submit` permission.
- The server resolves the active offering and assessment from trusted tenant context.
- Submission requires at least one active enrollment, a maximum of 200 active enrollments, and exactly one valid saved draft score for each active enrollment. Incomplete or oversized rosters are rejected without partial submission.
- The state transition uses the assessment document as the shared serialization guard with score writes. The transaction records submitter/time, transitions open → submitted and appends `academic.gradebook.assessment.submitted` to the transactional outbox.
- Subsequent score writes are rejected because the assessment is no longer open. The browser does not supply tenant identity or determine completeness.

## Verification

- Service tests cover complete and incomplete rosters, empty and oversized rosters, permission separation, outbox rollback and score-write locking.
- Replica-set HTTP integration coverage verifies incomplete submission rejection, successful submission and post-submit score-write rejection.
- Frontend contract tests cover state gating, explicit confirmation, endpoint and response validation.
- PR #293 was merged after its required checks. The merged implementation is covered by service, replica-set HTTP integration and frontend contract tests.

## Remaining Gradebook work

At the time of this phase, independent moderation, grading schemes and result lifecycle were separate follow-ups. They were subsequently delivered in PR #295 (independent moderation), PR #299 (assessment publication and weighted calculation), PR #307 (active grading-scheme mapping), and later snapshot/release/student-history increments documented in the Gradebook workspace record. Transcript issuance, appeals/resits, cross-offering GPA/CGPA, broader enrolment lifecycle and full recovered frontend parity remain separate work. This phase does not mark Gradebook or LRN-005 complete.
