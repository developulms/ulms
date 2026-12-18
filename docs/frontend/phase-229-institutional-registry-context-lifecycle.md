# Phase 229 — Institutional registry context lifecycle

Date: 18 December 2026  
Status: Implemented on pull-request branch; CI verification pending.

## Changes

- Invalidate pending registry reads and create/archive mutations on tenant replacement and session expiry.
- Clear protected registry rows and close/reset pending create and archive UI state.
- Reload the registry under the active tenant after institution replacement.
- Clear protected rows and require sign-in after session expiry.
- Remove listeners and invalidate pending work on unmount.
- Add regression tests for tenant and session transitions.

## Acceptance still required

- Exact-head CI, frontend test suite, typecheck/build, CodeQL, dependency review and governance.
- Browser acceptance switching institutions during registry load, create and archive.
- Live OIDC expiry/re-authentication and multi-tab context replacement.
- Deployed cross-tenant denial for registry read/create/archive.
- Verify ownership and audit trail enforcement in the authoritative API.

This phase does not claim the complete institutional lifecycle or production readiness.
