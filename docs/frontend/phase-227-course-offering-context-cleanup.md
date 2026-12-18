# Phase 227 — Course catalogue and offering context cleanup

Date: 18 December 2026  
Status: Implemented on pull-request branch; CI verification pending.

## Implementation

- Subscribe to tenant-context replacement and session-expiry events.
- Invalidate pending course/offering reads and mutations.
- Clear tenant-scoped courses, offerings, calendars and organization hierarchy.
- Clear filters, selected tabs, create/edit forms and lifecycle action snapshots.
- Reload all registry projections after tenant replacement.
- On session expiry, mark course, offering, calendar and organization projections unauthorized and require re-authentication.
- Remove event listeners and invalidate pending work on unmount.

## Regression coverage

- Institution switch clears all registry data and form state before reload.
- Session expiry clears protected state and marks every registry unavailable due to missing authentication.
- Existing mutation/unmount stale-result protections remain covered.

## Acceptance still required

- CI, full workspace tests, typecheck/build, CodeQL, dependency review and governance.
- Authenticated browser switch between two real institution memberships.
- Cross-tenant denial tests for course, offering, calendar and organization APIs.
- Live OIDC expiry and re-authentication test.
- End-to-end offering activation, registration capacity, timetable, attendance and course completion acceptance.

This phase does not claim whole academic lifecycle or production acceptance.
