# Learning submission response integrity — Phase 197

## Finding

The student submission UI previously treated any successful HTTP response as a saved submission, then refreshed the assignment list. The refresh helper intentionally converts read failures into an unavailable state, so the write path could report success without validating the mutation response or proving that the returned submission belonged to the selected assignment.

## Change

- Validate the POST response with the strict Learning submission contract.
- Verify that the returned assignment identifier matches the selected assignment before changing local state.
- Update the matching assignment's submission from the validated server response, avoiding an unnecessary read-after-write request.
- Show success only after the saved submission is validated; on an invalid response, retain the draft response and tell the user to refresh before retrying to avoid duplicate attempts.

## Scope

This hardens the existing text submission/resubmission flow. It does not claim support for file uploads, offline submission queues, plagiarism workflows, attendance, course content delivery or integrated assessment-to-gradebook linkage.

## Validation

A regression test asserts response validation, assignment identity matching, verified local-state update and success messaging. Exact-head CI, TypeScript, build, frontend tests, repository governance, dependency review and CodeQL must pass before merge.
