# Phase 234 — Cross-tab authenticated session invalidation

Date: 19 December 2026  
Status: Merged to `main`; exact-head CI, CodeQL, dependency review and governance checks passed.

## Problem

Phase 222 clears the current tab after an authenticated API request receives HTTP 401, but another open ULMS tab could retain stale in-memory authentication and tenant context. A user signing out in one tab could also leave another tab displaying authenticated workspace state.

## Implemented frontend behavior

- Broadcast a non-credential invalidation signal through browser local storage after local logout or authenticated HTTP 401 expiry.
- Subscribe to matching browser storage events in other tabs and clear the receiving tab's local session and active tenant context.
- Dispatch the existing session-expiry event so the established application cleanup path clears authenticated workspace state and prompts fresh sign-in.
- Use `signOut(false)` for remotely triggered cleanup to prevent rebroadcast loops.
- Preserve the distinction between HTTP 401 session expiry and HTTP 403 authorization denial.
- Treat unavailable or blocked browser storage as a best-effort broadcast failure; local sign-out cleanup still proceeds.
- Do not persist bearer tokens, identity claims or tenant data in the cross-tab signal.

## Tests

- Non-credential signal format.
- Filtering of unrelated keys and deletion events.
- Listener cleanup.
- Storage failure handling.
- Session-expiry event dispatch and local cleanup contract.
- No rebroadcast during remote cleanup.
- HTTP 403 preserves the authenticated session.

## Verification

- PR #662 merged by squash to `main`.
- Merge commit: `80158acf3a185669175231fc198b95472be87adc`.
- Exact PR head: `39d451e3d011b8ee8e9c5a92c3f60b618049191d`.
- Exact-head CI build/typecheck/tests, CodeQL, dependency review and required governance checks all passed.
- Post-merge checks were queued at the time this note was prepared; verify their final results separately.
- Source-level and CI verification do not prove browser behavior in every supported browser or the live OIDC/API revocation lifecycle.

## Remaining acceptance

- Multi-tab browser E2E in supported browsers.
- Actual issuer/session revocation and refresh-token rotation.
- Tenant-switch stale-response cancellation.
- MFA step-up expiry.
- Re-authentication against the deployed API.

## Files changed

- `apps/web/src/session-invalidation.mjs`
- `apps/web/src/session-invalidation.d.mts`
- `apps/web/src/App.tsx`
- `apps/web/src/auth-session-expiry.test.mjs`
- `apps/web/src/session-invalidation.test.mjs`

PR: https://github.com/developulms/ulms/pull/662
