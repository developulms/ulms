# Academic calendar version history

## Contract

- `GET /academic/calendars/:calendarId/revisions?limit=25&before=<ISO timestamp>` returns immutable calendar snapshots for the active tenant, newest calendar version first. The `before` cursor is the `calendarUpdatedAt` value of the last item from the previous page.
- The limit defaults to 25 and is bounded from 1 through 100. The optional `before` cursor must be a canonical ISO timestamp and returns only older versions.
- The endpoint requires `academic.calendar.read` and first resolves the calendar through the tenant-scoped repository. A calendar belonging to another tenant is returned as not found.
- Each revision contains `calendarId`, `calendarUpdatedAt`, `action`, `recordedAt`, `recordedBy` and the complete calendar snapshot, including its embedded terms and status.
- Actions are `created`, `metadata-updated`, `terms-updated`, `term-activated`, `term-completed`, `published`, `archived` and `reopened`.

## Transaction and immutability

- A revision is inserted in the same MongoDB transaction as the calendar create, metadata update, term replacement or publish operation that produced that version.
- If the calendar write or transactional outbox append fails, the revision insert rolls back with it.
- Revisions are application-append-only: the academic calendar service exposes no revision update/delete operation. A unique tenant/calendar/version index prevents duplicate snapshots for one calendar version.
- The revision collection has strict MongoDB schema validation and tenant-scoped repository access.

## Migration and indexes

Migration `0009` creates `academic_calendar_revisions` and the following indexes:

- Unique `(tenantId, calendarId, calendarUpdatedAt)` for one snapshot per calendar version.
- `(tenantId, calendarId, recordedAt DESC)` for bounded history retrieval.

## Boundaries

Version history is read-only. The frontend provides a cursor-paginated History viewer. Restoring an old snapshot, term cancellation/rollback, effective-dated calendar policies, browser accessibility acceptance and production backup/restore verification remain separate work. The module remains in progress.
