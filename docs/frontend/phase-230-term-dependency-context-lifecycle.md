# Phase 230 — Academic term dependency context lifecycle

Date: 18 December 2026  
Status: Implemented on pull-request branch; CI verification pending.

## Changes

- Invalidate pending dependency reads and register/release mutations on institution replacement and session expiry.
- Clear protected dependency rows, selected dependency ID, release reasons and transient messages.
- Reload the dependency register for the active institution after tenant replacement.
- Mark the register unauthorized and require sign-in after session expiry.
- Remove lifecycle listeners and invalidate outstanding work on unmount.
- Add regression coverage for both transitions.

## Acceptance still required

- Exact-head CI, frontend tests, typecheck/build, CodeQL, dependency review and governance.
- Browser tests switching institutions while dependency registration/release is pending.
- Live OIDC expiry/re-authentication and multi-tab context replacement.
- Deployed cross-tenant and role-denial tests for dependency list/register/release APIs.
- Verify the API preserves immutable audit events and term lifecycle constraints.

This phase does not claim complete academic term governance or production readiness.
