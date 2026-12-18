# Phase 227 — Student released-results tenant/session cleanup

Date: 18 December 2026  
Status: Implemented on pull-request branch; CI verification pending.

## Scope

Protect official student-facing released academic results from stale display when an authenticated student changes institution or the session expires.

## Implementation

- Subscribe to tenant-context replacement and session-expiry events.
- Clear released snapshot rows, pagination cursor/has-more state, loaded flags, in-flight request flags, consumed cursor history and snapshot de-duplication state.
- Reset search and sort filters when changing institutions.
- On tenant replacement, invalidate the old request generation and reload released-result history under the new authenticated membership.
- On session expiry, clear protected records and show an explicit re-authentication message.
- Invalidate outstanding requests on unmount without setting React state during cleanup.
- Remove both event listeners on unmount.

## Regression coverage

- Tenant change clears all snapshot and pagination state before a new authenticated request.
- Session expiry clears results and requests re-authentication.
- Listener cleanup and outstanding-request invalidation remain covered.

## Acceptance still required

- Exact-head CI, frozen-lockfile install, typecheck/build, complete tests, CodeQL, dependency review and governance.
- Authenticated browser test across two student institution memberships, including pagination and CSV export.
- Real OIDC expiry/re-authentication test and multi-tab tenant replacement test.
- Deployed cross-tenant denial test for released-results history and snapshot access.
- Confirm exports never retain data from a prior tenant after switching.

This is frontend defense-in-depth, not a production deployment acceptance claim.
