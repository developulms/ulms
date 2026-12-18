# Phase 228 — Student released-results context cleanup

Date: 18 December 2026  
Status: Implemented on pull-request branch; CI verification pending.

## Implementation

- Subscribe to active-tenant replacement and authenticated-session expiry.
- Invalidate outstanding result-history reads and reset in-flight request state.
- Clear immutable released-result snapshots, continuation cursors, has-more state, consumed-cursor tracking and duplicate-snapshot tracking.
- Clear filters, loaded state, busy state and stale notices.
- On tenant replacement, require a fresh explicit user load for the active institution.
- On session expiry, clear protected result history and show a re-authentication message.
- Remove listeners and invalidate outstanding reads on unmount.

## Regression coverage

- Tenant switch clears result snapshots, pagination and cursor-integrity state.
- Session expiry clears protected results and requests a new sign-in.
- Existing unmount invalidation and pagination/export tests remain in place.

## Acceptance still required

- CI, complete tests, typecheck/build, CodeQL, dependency review and governance.
- Authenticated browser test across two institution memberships.
- Deployed cross-tenant denial test for released-result history and CSV export.
- Live OIDC expiry/re-authentication and multi-tab tenant-change acceptance.
- Verify that server APIs never return draft, revoked, superseded or cross-tenant result snapshots.

This phase is browser-side defense-in-depth and does not claim full transcript lifecycle or production acceptance.
