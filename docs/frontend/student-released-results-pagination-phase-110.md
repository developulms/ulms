# Student released-results pagination safety — Phase 110

## Changes

- Ignore stale asynchronous history responses after a newer refresh has started.
- Prevent overlapping pagination requests while allowing a fresh refresh to supersede an in-flight request.
- Track consumed cursors and reject repeated cursors or pagination loops instead of allowing an endless history traversal.
- Reject duplicate snapshot identifiers returned across adjacent pages rather than silently hiding inconsistent server results.
- Keep pagination state updates scoped to the current request generation so an old response cannot replace the current student view.

## Security and integrity boundaries

- The endpoint continues to resolve the student and active tenant from the authenticated server-side identity.
- Client validation is a defensive display boundary; tenant authorization, student-record linkage, release eligibility and cursor integrity remain server responsibilities.
- No student identity, tenant identifier, released result or credential is persisted by this change.

## Verification

Require exact-head frontend typecheck, production build/PWA verification, tests, CodeQL, dependency review and repository-governance checks before merge.
