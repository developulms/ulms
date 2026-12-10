# Academic calendar version history

## API contract

- `GET /academic/calendars/:calendarId/revisions?limit=25&before=<ISO timestamp>` returns immutable calendar snapshots for the active tenant, newest calendar version first.
- The limit defaults to 25 and is bounded from 1 through 100. The optional `before` cursor must be a canonical ISO timestamp and returns only older versions.
- The endpoint requires `academic.calendar.read` and resolves the parent calendar through the active tenant-scoped repository. A calendar belonging to another tenant is returned as not found.
- Each revision contains `calendarId`, `calendarUpdatedAt`, `action`, `recordedAt`, `recordedBy` and the complete calendar snapshot, including embedded terms and status.
- Actions: `created`, `metadata-updated`, `terms-updated`, `term-activated`, `term-completed`, `published`, `archived` and `reopened`.

## Transaction and immutability

- A revision is inserted in the same MongoDB transaction as the calendar create, metadata update, term replacement, publish, term activation/completion, archive or reopen operation that produced the version.
- If the calendar write or transactional outbox append fails, the revision insert rolls back with it.
- Revisions are application-append-only: the academic calendar service exposes no revision update/delete operation. A unique tenant/calendar/version index prevents duplicate snapshots for one calendar version.
- The revision collection uses strict MongoDB schema validation and tenant-scoped repository access.

## Migration and indexes

Migration `0009-academic-calendar-revisions` creates `academic_calendar_revisions` with:
- Unique `(tenantId, calendarId, calendarUpdatedAt)` index for one snapshot per calendar version.
- `(tenantId, calendarId, recordedAt DESC)` index for history retrieval.

## Frontend behavior

The approved responsive ULMS interface exposes a read-only History viewer for calendars. It shows version action, actor, status, date range and term snapshots with cursor-based Load older pagination. History state is cleared on sign-out and institution switch. It does not expose a restore action.

## Verification

PR #130 merged as `4940ab2b559e43d75727b7f3d2a91e8a6d9cca53` from exact head `97b8e0e9517d76b1016990f3315250a3c697080f`. Repository governance, Dependency Review, CodeQL and ULMS CI all passed on that exact head. CI included frozen dependency installation, typecheck, workspace build and the complete test suite. Replica-set integration tests verify tenant isolation, lifecycle snapshots, cursor pagination boundaries, invalid limit/cursor rejection and rollback on outbox failure.

## Boundaries and remaining work

History is read-only. Restoring an old snapshot, term cancellation/rollback, effective-dated institutional calendar policies, timetable/course offering/enrolment integration, browser accessibility acceptance and production backup/restore verification remain separate work. ACA-001 remains in progress.
