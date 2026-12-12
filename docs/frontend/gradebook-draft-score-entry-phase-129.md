# Gradebook draft score entry — Phase 129

## Delivered scope

- Added migration `0022` for tenant-scoped `academic_grade_assessment_entries`, with strict schema validation and a unique tenant/assessment/enrollment index.
- Extended the assessment validator with an optional integer `scoreWriteGuardRevision` used as a shared parent-document serialization guard.
- Added `GET /academic/gradebook/offerings/:courseOfferingId/assessments/:assessmentId/entries` under `academic.gradebook.score.read`.
- Added `PUT /academic/gradebook/offerings/:courseOfferingId/assessments/:assessmentId/entries/:enrollmentId` under `academic.gradebook.score.write`.
- Score reads return a bounded 200-row register derived from active tenant enrollment references for the selected offering. Missing scores are represented as `score: null`, revision 0 and `empty`; persisted entries are draft-only.
- Score writes require an open assessment, an active enrollment under the same offering and tenant, a finite score from zero through the assessment maximum, and a valid expected revision.
- New scores start at revision 1. Updates require an exact revision match and increment the revision; stale concurrent writes fail with a conflict instead of overwriting another staff member's work.
- Every score write increments the parent assessment's `scoreWriteGuardRevision` in the same transaction. This is the shared assessment-document write point required to serialize score writes against a future OPEN-to-SUBMITTED transition.
- Score entry and its actor-attributed transactional outbox event commit together. Audit/outbox failure aborts the score and parent serialization write.
- Connected the Gradebook roster workspace to an assessment selector, bounded score register, numeric validation, per-enrollment draft inputs, save feedback and revision display. Student display names appear only if the separately authorized identity projection has already been loaded.
- Added replica-set HTTP coverage for tenant isolation, score creation, maximum-score rejection and concurrent optimistic-revision saves.

## Verification coverage added

- Migration tests cover ordering, assessment guard validator extension, strict entry schema, unique and lookup indexes, and rerun behavior.
- Service tests cover bounded reads, active enrollment checks, assessment-open preconditions, finite score bounds, expected-revision validation, revision increments, distinct read/write permissions, stale-write conflicts, over-limit rejection and transaction rollback on outbox failure.
- Frontend contract tests reject malformed, duplicate, over-limit, assessment-mismatched, out-of-range and inconsistent revision/status responses.
- The HTTP integration test uses the repository's configured three-member MongoDB replica-set CI service to exercise real transactional score writes and concurrent same-revision requests.

## Security and lifecycle boundaries

- All collection access remains tenant-scoped through `TenantMongoCollectionFactory`; browser-supplied tenant identifiers are not accepted as authority.
- Score writes do not disclose student identity; identity remains a separate permissioned read.
- The parent assessment write serializes score updates against future assessment submission transitions. The submission API is not yet exposed in the current development API; when ported, it must conditionally update the same assessment document and validate the full active roster/score set inside its transaction.
- Enrollment lifecycle create/withdraw/transfer/archive writes are not yet coordinated with assessment submission. The current enrollment registry is still a controlled reference registry, not the complete enrollment lifecycle engine.
- Score records remain drafts. No moderation, grading scheme, weighted result calculation, immutable result snapshot, controlled release or student results publication is implemented by this phase.

## Status

This phase connects draft score reads and writes only. It does not complete the Gradebook module or the broader 91-module frontend catalogue. Module completion counts are unchanged.
