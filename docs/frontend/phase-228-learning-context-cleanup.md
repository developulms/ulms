# Phase 228 — Learning tenant/session cleanup

Date: 18 December 2026  
Status: Implemented on pull-request branch; CI verification pending.

## Scope

Prevent student assignments, submitted work, instructor assignments and review records from remaining visible or actionable after institution replacement or session expiry.

## Implementation

- Subscribe to tenant-context replacement and session-expiry events.
- Invalidate student assignment reads, instructor assignment reads, instructor offering-context mutations and submission/review reads.
- Clear student assignments, instructor assignments, submissions, selected assignment, learner response, instructor feedback, offering ID and assignment form state.
- On institution replacement, reload the student assignment view under the active membership; require the instructor to re-enter an offering ID before loading instructor records.
- On session expiry, clear protected records and show a re-authentication message.
- Remove listeners and invalidate pending work on unmount.

## Regression coverage

- Tenant replacement clears student and instructor projections and reloads student assignments.
- Session expiry clears protected data and marks the workspace unavailable.
- Request generations and listener cleanup remain covered.

## Acceptance still required

- CI, full typecheck/build and test suite.
- Authenticated browser test switching between institutions during assignment creation, submission, publish, close and review.
- Deployed cross-tenant denial for student assignment/submission and instructor offering/review APIs.
- OIDC expiry/re-authentication and multi-tab acceptance.
- Verify no stale submitted response or instructor feedback can be reintroduced by delayed requests.

This phase is frontend defense-in-depth, not a production acceptance claim.
