# Learning assignment draft recovery — Phase 195

## Purpose

Make the instructor assignment workflow recoverable when draft creation succeeds but the separate publish operation fails.

## Frontend behavior

- Validates that the assignment creation endpoint returned a valid draft before proceeding.
- Immediately retains the verified draft in the instructor's visible assignment list.
- Clears the creation form only after the draft is confirmed saved.
- Validates the publish response and updates the visible assignment only when the server confirms the published lifecycle state.
- If publication fails, keeps the saved draft visible and explains that it can be retried.
- Adds an explicit Publish draft action for saved drafts, using the existing tenant-scoped API and server authorization.
- Keeps close actions restricted to published assignments.

## Validation

A frontend regression test covers draft response validation, saved-draft recovery messaging, explicit retry action and publish response validation. Exact-head TypeScript, build, frontend tests, governance, dependency review and CodeQL must pass before merge.

## Scope boundary

This improves recovery for the existing assignment lifecycle. It does not add unsupported learning-content, attendance, discussion or assessment APIs, and it does not change the 91-module roadmap completion counts.
