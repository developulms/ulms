# REC-001 — Grade entry

## Implemented increment
The Gradebook API and workspace support bounded active-enrollment rosters, explicit student identity projections under separate permission, draft score entry/revision, validation against assessment limits and optimistic concurrency. Mutations use tenant-scoped MongoDB collections and transactional outbox events.

## Remaining acceptance
Institution-specific grading rules, full audit review, registrar workflows, cross-domain academic record integration, replica-set/browser/accessibility and production acceptance remain open.

**Status: In progress; this is not whole-module acceptance.**
