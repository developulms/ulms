# Phase 218 — Gradebook row-action accessibility

## Change

- Added contextual accessible names to repeated Gradebook assessment, student-account, score, moderation and result-release actions.
- Names include the relevant assessment name and ID, student identity context, enrollment ID or immutable snapshot ID.
- Existing handlers and business safeguards remain unchanged.

## Validation

- Added focused regression coverage for every contextual name and existing action wiring.
- Exact-head CI, typecheck/build, tests, CodeQL, Dependency Review and Repository Governance must pass before merge.

## Scope boundary

This improves assistive-technology navigation in existing Gradebook workflows. It does not complete transcripts, GPA/CGPA, progression, appeals/resits or all academic-record modules.
