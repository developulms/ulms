# REC-001 — Grade entry

## Delivered increment

The existing tenant-scoped Gradebook draft score workflow now appends an immutable history record for every saved score revision. Each record captures the tenant, course offering, assessment, enrollment, score-entry identifier, revision, previous score (null on first entry), new score, trusted actor subject and occurrence timestamp.

The score-entry mutation, append-only history record and transactional outbox event are written in the same MongoDB transaction. The actor is taken from the server-verified tenant context, never from the client payload. Existing score revision checks, assessment-open guard, active-enrollment check, score maximum validation and academic.gradebook.score.write authorization remain in force.

## MongoDB Native persistence

Migration 0060 creates academic_grade_assessment_score_history with strict JSON schema validation. A unique tenant/assessment/enrollment/revision index prevents duplicate history revisions; a tenant/offering/assessment/enrollment/time index supports bounded future history reads.

## Verification included

- Service tests cover first score entry, subsequent revision, previous/new values, actor attribution, preservation of earlier history and rollback when outbox append fails.
- Migration tests cover registration order, strict schema, unique revision index and safe reapplication.

## Acceptance still outstanding

- Authenticated, permission-controlled, bounded history-read API and frontend history timeline.
- Explicit separation of grade-entry, grade-review and result-publication roles and ABAC conditions.
- Live MongoDB replica-set migration, concurrent score-writer and transactional rollback acceptance.
- Browser accessibility/E2E across lecturer, reviewer and student-facing result surfaces.
- Full alignment with institutional grading policies, appeals and downstream academic-record workflows.

REC-001 is **In progress**, not complete. The current Gradebook score entry is not promoted to full module acceptance by this increment alone.
