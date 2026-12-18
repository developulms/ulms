# Phase 227 — Student released-results context lifecycle

Date: 18 December 2026  
Status: Implemented on pull-request branch; CI verification pending.

## Changes

- Clear protected result rows, pagination cursors, snapshot de-duplication state, history filters, notices and loading flags when tenant context changes or the session expires.
- Invalidate outstanding result reads and prevent stale responses from repopulating the workspace.
- Reload released results after an institution switch using the active context.
- Require sign-in after session expiry.
- Remove event listeners and invalidate outstanding requests on unmount.
- Add regression coverage for both transitions.

## Acceptance still required

- Exact-head CI, full frontend tests, typecheck/build, CodeQL, dependency review and governance.
- Browser test switching institutions during paginated history reads.
- Live OIDC expiry/re-authentication and multi-tab context replacement.
- Deployed cross-tenant and cross-subject denial for result snapshots and history.
- Verify authoritative result-release and audit records remain server-controlled.

This phase does not claim complete student lifecycle or production readiness.
