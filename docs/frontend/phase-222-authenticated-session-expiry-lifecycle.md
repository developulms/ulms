# Phase 222 — Authenticated frontend session-expiry lifecycle

Date: 16 December 2026  
Status: Merged and exact-head CI/security/governance verified.  
Merge commit: `adde66f59c1c0a2e50df70e2f05afeda3b79c605` (PR #537).

## Problem

The shared frontend API client previously treated HTTP 401 and HTTP 403 identically. That conflated an expired/invalid authentication session with a valid authenticated user's lack of permission. It could also leave stale authenticated tenant/workspace state visible after the server rejected the bearer session.

## Implemented behavior

- A small shared classifier maps HTTP 401 to `session-expired`, HTTP 403 to `forbidden`, and all other statuses to no authentication transition.
- On HTTP 401, the API client clears the local session and active tenant context, dispatches a session-expiry event, and rejects the request through the existing authentication error path.
- The application listens for the event and invokes its established sign-out cleanup, clearing authenticated tenant and workspace state before presenting a fresh-sign-in message.
- On HTTP 403, the client rejects the unauthorized operation without clearing a still-valid session, allowing other permitted workspace operations to continue.
- Focused tests cover classifier status behavior and application-level cleanup/preservation contracts.

## Verification

All checks for the exact merged head passed:

- ULMS continuous integration: frozen-lockfile install, three-member MongoDB replica-set startup, authenticated worker-role MongoDB setup, typecheck, workspace builds and test suite.
- CodeQL.
- Dependency Review.
- Repository Governance.

## Remaining production acceptance

This change is a frontend session-state correction. It does not by itself prove the full OIDC lifecycle. Remaining acceptance includes real issuer/client configuration, refresh-token rotation and revocation behavior, multi-tab expiry propagation, tenant-switch stale-response cancellation, MFA/step-up expiry, browser E2E against the deployed API, and verified re-authentication after expiry.

## Files changed

- `apps/web/src/App.tsx`
- `apps/web/src/auth-http-response.mjs`
- `apps/web/src/auth-http-response.d.mts`
- `apps/web/src/auth-http-response.test.mjs`
- `apps/web/src/auth-session-expiry.test.mjs`

PR: https://github.com/developulms/ulms/pull/537
