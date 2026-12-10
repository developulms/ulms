# Academic calendar term editing

## Scope

This delivery adds controlled editing of the term list on an existing academic calendar. It does not permit changes to the calendar's academic-year identity, timezone or outer date boundaries, and it does not permit edits after publication.

## API contract

- Method and path: `PATCH /api/academic/calendars/:calendarId/terms`
- Required permission: `academic.calendar.update`
- Request body: `{ "terms": [{ "code": "SEM1", "name": "Semester One", "startDate": "2027-08-01T00:00:00.000Z", "endDate": "2027-12-15T00:00:00.000Z" }], "expectedUpdatedAt": "2026-12-10T10:00:00.000Z" }`
- The request replaces the complete term list; it is not a partial per-term patch.
- At most 16 terms are accepted. Codes must be unique and valid, names must meet the existing length constraints, dates must be valid and remain inside the calendar, and terms must not overlap.
- The calendar must exist in the authenticated tenant and remain in `draft` status.
- Published calendars are immutable through this endpoint.

## Transaction and auditability

The service reads the calendar, checks the trusted tenant-scoped authorization decision, validates the replacement term list against the persisted calendar boundaries, compares the supplied canonical `expectedUpdatedAt` with the persisted version, conditionally updates only that same draft version using a MongoDB compare-and-set filter, and appends `academic.calendar.terms.updated` to the transactional outbox in the same MongoDB transaction. A stale editor, competing term edit or concurrent publication causes a conflict rather than silently overwriting a newer version.

The update records the authenticated subject and timestamp. The outbox payload contains the calendar ID and term count; it does not copy user-supplied term content into the event payload.

## Frontend behavior

The academic calendar workspace exposes term editing only for draft records. It uses the authenticated API and does not synthesize tenant IDs or sample calendar records. Validation remains authoritative on the API.

## Version history

Every calendar create, metadata update, term replacement and publish operation records a full immutable snapshot in `academic_calendar_revisions` in the same MongoDB transaction. Read history with `GET /academic/calendars/:calendarId/revisions?limit=25`; the endpoint requires `academic.calendar.read`, resolves the parent calendar through the active tenant scope, and returns at most 100 snapshots ordered by calendar version descending. Failed writes or outbox appends roll back the revision with the calendar mutation. See [academic calendar version history](academic-calendar-version-history.md).

## Verification

Service tests cover strict payload validation, stale-token rejection, compare-and-set race rejection without outbox publication, actor attribution, transaction session reuse and event publication. The live replica-set HTTP test covers same-tenant success, stale-write conflict, cross-tenant denial and tenant-scoped outbox events. The validation suite covers date boundaries, unique codes, term limits and overlap rejection. The pull request must pass the repository's exact-head CI, security and governance workflows before merge.

## Remaining scope

This capability does not complete the academic calendar product module. Calendar-level editing, version history, term lifecycle transitions, archival, broader academic workflows and production identity provisioning remain separate work.
