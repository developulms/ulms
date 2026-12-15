# Phase 217 — Learning instructor action accessibility

## Change

- Repeated instructor assignment actions now expose contextual accessible names containing the assignment title and stable record identifier.
- Repeated submission review actions identify the submission and attempt for return-for-revision and mark-reviewed decisions.
- Existing mutation handlers, lifecycle guards, offering scope checks and response validation are unchanged.
- A focused regression test guards the accessible names and confirms the existing click handlers remain connected.

## Scope boundary

This improves assistive-technology navigation in the existing partial Learning & Teaching assignment workflow. It does not complete course content, attendance, discussions, assessment-to-gradebook linkage, or LRN-001 through LRN-008.

## Validation

Submitted for exact-head ULMS CI, TypeScript/build, frontend tests, CodeQL, Dependency Review and Repository Governance. No test result is claimed until GitHub reports it.
