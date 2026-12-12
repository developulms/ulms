# Academic calendar scheduled-term cancellation UI — Phase 142

## Scope

Connect the approved academic calendar workspace to the existing tenant-scoped scheduled-term cancellation API.

## Frontend behavior

- Published calendars expose a Cancel term action only for terms still in the scheduled state.
- The cancellation form requires a reason between 10 and 500 characters and displays the calendar and term context before submission.
- The request sends the server-issued calendar `updatedAt` value as `expectedUpdatedAt`; it does not construct or accept a tenant identifier.
- The UI explains that active downstream dependencies block cancellation and that the server rechecks lifecycle, revision and dependency state.
- On success, the calendar register reloads and the UI confirms that the reason is retained in immutable revision history.
- On authorization, stale-version or dependency conflicts, the operation fails visibly and no local cancellation is applied.
- The cancellation form and reason are cleared when the active institution changes.

## Security and integrity boundary

The browser only offers the action for a published calendar and scheduled term. The API remains authoritative for permission `academic.calendar.term.cancel`, trusted tenant context, current calendar revision, term lifecycle, active dependency checks, immutable revision creation and transactional outbox publication. A client-side button condition is not an authorization boundary.

## Verification

A dependency-free Node test checks action eligibility, the exact guarded endpoint/payload, reason bounds, server-side dependency messaging and tenant-switch clearing. Full exact-head TypeScript analysis, production/PWA build, test suite, CodeQL, dependency review and repository governance remain required before merge.

## Status

This adds the missing cancellation interaction only. It does not complete the academic calendar module or downstream timetable, course, enrolment, attendance, assessment or finance workflows.
