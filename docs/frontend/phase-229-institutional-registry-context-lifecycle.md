# Phase 229 — Institutional registry context lifecycle

Date: 18 December 2026  
Status: Implemented on pull-request branch; CI verification pending.

## Changes

- Invalidate outstanding registry reads and create/archive mutations on tenant replacement or session expiry.
- Clear protected registry rows, search filters, registration form values and archive/withdrawal dialog state.
- Reload the registry after institution replacement under the active tenant context.
- Mark the workspace unauthorized and require sign-in after session expiry.
- Remove event listeners and invalidate outstanding work on unmount.
- Add regression coverage for tenant and session transitions.
- Correct the lifecycle regression assertion to verify independent request and mutation generation invalidation.

## Acceptance still required

- Exact-head CI, workspace typecheck/build, full tests, CodeQL, dependency review and governance.
- Browser tests for tenant switch during registry mutations and concurrent archive/withdrawal.
- Live OIDC expiry/re-authentication and multi-tab context replacement.
- Deployed cross-tenant and role-denial tests for registry list/create/archive endpoints.
- Verify owning-domain lifecycle effects and audit events remain authoritative.

This phase does not claim the full institutional resource lifecycle or production readiness.
