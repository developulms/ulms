# Phase 224 — Student Portal tenant and session context cleanup

Date: 18 December 2026  
Status: Implemented on pull-request branch; CI verification pending.

## Problem

The authenticated student course-registration workspace loaded offerings and enrolment history on mount and invalidated requests on unmount, but it did not independently subscribe to active-tenant replacement or session-expiry events. If the workspace remained mounted while the context changed, already-rendered tenant-specific records and pending withdrawal state could remain visible until a subsequent successful load or unmount.

## Implementation

- Subscribe to `ulms:tenant-context-changed` and `ulms:session-expired`.
- On institution change, invalidate pending read and mutation generations, clear offerings, enrolment history, active mutation state and withdrawal dialog snapshots, then reload both API projections under the active context.
- On session expiry, invalidate pending work, clear all protected student data and withdrawal state, set both data sources to unauthorized and display a re-authentication message.
- Remove both event listeners on unmount.
- Preserve the server-authoritative student identity resolution, existing self-service authorization, and optimistic concurrency checks.

## Regression coverage

- Institution change clears all student/tenant-scoped records and invalidates pending mutations.
- Session expiry clears protected data and disables registration/withdrawal via unauthorized availability state.
- Both listeners are removed on unmount.

## Acceptance still required

- Frozen-lockfile workspace install, typecheck, build and full tests.
- Authenticated browser test across two real tenant memberships.
- Deployed cross-tenant denial test proving the API never returns the prior tenant's records.
- Real OIDC expiry and re-authentication test in the deployed browser.
- Full registration policy completion (waitlists, prerequisite evaluation, fee holds and timetable collision checks) remains a separate domain lifecycle requirement.

This frontend cleanup is defense-in-depth. It does not claim full student lifecycle or production deployment acceptance.
