# REC-001 — Immutable grade score history increment

**Programme status:** In Progress  
**Increment:** 27 December 2026  
**Scope:** API and persistence foundation; not full module acceptance.

## Implemented in this increment

- Every successful draft score create or revision appends a tenant-owned history document.
- Each record stores the course offering, assessment, enrollment, score-entry identifier, monotonic score revision, previous score, new score, trusted actor subject and occurrence timestamp.
- The score mutation, history append and existing transactional outbox event execute in the same MongoDB transaction. An outbox failure therefore rolls back the score and its history record together.
- A dedicated `academic.gradebook.score.history.read` permission protects a bounded history endpoint.
- Reads revalidate the active tenant offering, assessment and enrollment, emit a transactional audit/outbox event, sort deterministically and omit tenant ownership metadata from the response.
- Migration `0066` creates a strict MongoDB Native validator, a unique tenant/assessment/enrollment/revision index and a tenant-scoped history lookup index.

## Migration ordering

Migration `0060` is already assigned on current main to the learning-attendance correction ledger. The original stacked REC-001 branch's proposed `0060` migration must not be copied over it. This increment uses `0066`, after the current main migration `0065`.

## Remaining acceptance

- Verify migration application and concurrent score revisions against the production-equivalent MongoDB replica set.
- Confirm institutional role and ABAC grants for history read, including lecturer, moderator, registrar and auditor boundaries.
- Add an accessible Gradebook UI for viewing score revision history.
- Run authenticated browser E2E and tenant-isolation negative tests.
- Integrate with appeals, academic records, transcripts and institutional retention policy.

Do not mark REC-001 complete until the full module acceptance gates are evidenced.
