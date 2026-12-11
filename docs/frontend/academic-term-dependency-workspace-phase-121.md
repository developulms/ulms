# Academic term dependency workspace — Phase 121

## Scope

Connected the academic calendar interface to the existing term-dependency lifecycle and added the missing read endpoint required for a usable dependency register.

## User-facing workflow

- Open **Dependencies** for any term in a published academic calendar.
- Inspect registered timetable, course-offering, enrolment, attendance, assessment and finance references.
- Register an existing domain record against a scheduled or active term.
- Release an active dependency only with a 10–500 character reason.
- Review release attribution and timestamps.
- Completed and cancelled terms remain inspectable and releasable, but the UI does not offer new registrations.

## API and security

- Added GET /academic/calendars/:calendarId/terms/:termCode/dependencies.
- Read access requires academic.calendar.read; register/release retain academic.calendar.term.dependency.manage.
- The service validates the calendar and term, checks current authorization against tenant context, and queries through the tenant-scoped Mongo collection.
- Results are deterministically ordered and bounded to 200 records.
- Existing register/release transaction, dependency guard and outbox behavior remains authoritative.

## Frontend integrity

- Uses the shared authenticated request client and active tenant context.
- Validates every returned dependency's calendar/term identity, type, lifecycle, timestamps and unique identifier before display.
- Rejects malformed or duplicate records; does not invent linked records or simulate successful writes.
- Stale loads are ignored when the selected term changes.

## Tests

- API service test covers tenant-scoped filtering, deterministic ordering, the 200-record bound, unknown terms and invalid term codes.
- Dependency-free frontend contract tests cover parent identity, dependency types, lifecycle metadata and duplicate identifiers.

## Verification

Require exact-head typecheck, production/PWA build, full test suite, CodeQL, dependency review and repository governance before merge.
