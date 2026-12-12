# Academic calendar historical revision restore UI — Phase 143

## Scope

Expose the existing server-side historical draft snapshot restore operation in the academic calendar version-history workspace.

## Frontend behavior

- Restore actions appear only when the current calendar is a draft with all terms still scheduled and the selected historical snapshot belongs to that same calendar, is a draft, and contains only scheduled terms.
- The user must provide a 10–500 character reason and explicitly confirm replacement of current draft metadata and terms.
- The request submits the exact source revision identifier, the current server-issued calendar `updatedAt` optimistic-concurrency token, and the reason. No tenant identifier is accepted from the browser.
- On success, the workspace reloads the calendar register and immutable revision history; the restored snapshot is recorded as a new revision rather than mutating historical entries.
- Authorization, current-version, source-snapshot and active downstream dependency failures are surfaced without optimistic local mutation.
- Pending restore state is cleared on institution change and when the history panel closes.

## Integrity boundary

The API remains authoritative for `academic.calendar.revision.restore`, trusted tenant context, current draft status, term lifecycle, revision ownership, active dependency checks, policy pin validation, immutable revision creation and transactional outbox behavior. The frontend eligibility conditions are usability hints, not security controls.

## Verification

A dependency-free Node test covers eligibility, exact endpoint/payload, reason bounds, refresh behavior and tenant-switch clearing. Exact-head CI, TypeScript analysis, production/PWA build, full tests, CodeQL, dependency review and governance checks must pass before merge.

## Status

This completes the frontend entry point for the existing guarded restore operation. It does not complete the academic calendar module or downstream timetable, course, enrolment, attendance, assessment and finance integrations.
