# Phase 226 — Gradebook tenant and session context cleanup

Date: 18 December 2026  
Status: Implemented on pull-request branch; CI verification pending.

## Scope

Prevent academic gradebook projections and pending grade/result mutations from remaining visible or actionable after institution replacement or authenticated-session expiry.

## Implementation

- Register listeners for `ulms:tenant-context-changed` and `ulms:session-expired`.
- Centralize invalidation of offering, assessment, roster, identity, score, moderation, grading-scheme, result, snapshot, release-history and account-link request/mutation generations.
- Clear pending result-release intent.
- On institution replacement, clear the selected offering and all dependent projections, clear old offering choices and reload the authenticated user's available offerings.
- On session expiry, clear the selected offering and offering choices, stop the loading state and require re-authentication.
- Remove listeners and invalidate all pending work on unmount.

## Regression coverage

- Tenant-switch handler invalidates pending work, clears the selected offering, and reloads offering choices.
- Session-expiry handler invalidates pending work, clears offering state and presents a re-authentication message.
- Both listeners are removed during cleanup.

## Acceptance still required

- CI, workspace typecheck/build, complete test suite, CodeQL, dependency review and governance.
- Browser acceptance with two real institution memberships while switching during assessment save, score save, moderation, identity-link mutation and result release.
- Live OIDC expiry/re-authentication and multi-tab session replacement tests.
- Deployed cross-tenant denial tests for assessment, roster, identity links, score entries, result snapshots and release history.
- Verify MongoDB replica-set transaction boundaries and audit trails for every grade mutation.

This phase does not claim the complete academic lifecycle or production acceptance.
