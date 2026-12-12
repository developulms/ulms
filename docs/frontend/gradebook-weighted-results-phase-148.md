# Gradebook weighted results — Phase 148

**Status:** Merged in PR [#300](https://github.com/developulms/ulms/pull/300) as `bb6fecc5843354ce2fd94d4190c02ed4d01c6a0a`; exact-head CI, CodeQL, dependency review, governance and three-member replica-set acceptance passed.  
**Recovered source alignment:** Phases 46 and 48 in `helloinnovators4/ulms`; adapted to current tenant-context, MongoDB and outbox architecture.  
**Module:** LRN-005 Gradebook — remains In progress; 91-module counts unchanged.

## Delivered

- Added a separate authorized assessment publication transition. Only an APPROVED assessment with verified, distinct submitter and moderator attribution can be published. The transition is optimistic-revision guarded, transactional and emits `academic.gradebook.assessment.published`.
- Added `GET /academic/gradebook/offerings/:courseOfferingId/results`, protected by `academic.gradebook.course-results.read`.
- Calculation reads published assessments and the active enrollment roster in a transaction; offering state is guarded in the same transaction.
- Requires at least one published assessment, published assessment weights totaling exactly 100%, 1–100 published assessments, 1–200 active enrollments, and exactly one bounded saved score for every active enrollment in every published assessment.
- Rejects missing/extra score entries, duplicate enrollment coverage, roster drift, invalid assessment configuration, out-of-range scores and incomplete weight coverage.
- Calculates `Σ((score / maxScore) × weightPercentage)`, rounds to two decimal places after summation and returns sorted enrollment IDs with weighted percentages only.
- Returns `gradingScheme: null` when no institutional scale is active; no grade band, grade point or institutional default is fabricated.
- Appends `academic.gradebook.course-results.calculated` to the transactional outbox.
- Enables the Results tab, adds an explicit calculate/refresh action, validates the response strictly and clears stale result data on offering change or stale request completion.
- Adds helper contract tests, service tests and replica-set HTTP coverage for publication, weighted results and cross-tenant denial.

## API

- `POST /academic/gradebook/offerings/:courseOfferingId/assessments/:assessmentId/publish`
- `GET /academic/gradebook/offerings/:courseOfferingId/results`

## Explicitly outstanding

- Course-offering-bound versioned institutional grading scheme registry, activation/retirement and result mapping are now implemented in Phase 150.
- Immutable result snapshots and verified cursor-paginated snapshot history (Phases 54–55 and 62).
- Student identity provenance, academic result history and self-service read APIs (Phases 56–61 and 68–73).
- Institutional RELEASE/SUPERSEDE/REVOKE ledger, integrity chain, idempotency, institutional release UI and student released-result integration (Phases 63–71).
- Transcript issuance, GPA/CGPA, credits, appeals/resits and broader academic record requirements remain separate product scope.

This increment did not complete Gradebook or the 91-module frontend. Assessment publication is not official institutional result release.
