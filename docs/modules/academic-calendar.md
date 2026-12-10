# Academic calendar and term management

## Scope

The first academic domain module provides tenant-scoped academic-year calendars and bounded embedded terms. A calendar stores its year code, display name, IANA timezone, start/end dates, lifecycle status, creator/updater attribution and terms.

Terms are embedded because the term list is bounded (maximum 16) and calendar/term details are normally read and published together. Each term stores code, name, date range and lifecycle status. Unbounded activity history, enrolments and student records remain separate collections.

## Workflows implemented

- Create a draft calendar with validated year code, name, timezone and date range.
- Validate term codes, names, date boundaries, duplicate codes and overlapping periods.
- List calendars within the active tenant.
- Read a calendar by ID within the active tenant.
- Update draft calendar metadata (year code, name, IANA timezone and date range) only with the current canonical `updatedAt` version; stale writes are rejected and MongoDB compare-and-set is enforced. Existing term ranges are revalidated before the metadata update.
- Replace terms on a draft calendar only when the caller supplies the current canonical `updatedAt` version; stale writes are rejected with a conflict and the compare-and-set is enforced in MongoDB.
- Publish a draft calendar only when it contains at least one term.
- Record create, metadata-update, term-update and publish events in the transactional outbox in the same MongoDB transaction as the calendar write.
- Append immutable full calendar snapshots for create, metadata update, term replacement and publish in `academic_calendar_revisions`, within the same MongoDB transaction.
- Read tenant-scoped version history through `GET /academic/calendars/:calendarId/revisions`; supports a bounded limit and canonical `before` cursor for pagination.

## Authorization

API routes declare separate create/read/update/publish permissions. Version history requires `academic.calendar.read` and first resolves the parent calendar through the active tenant scope. Term updates require `academic.calendar.update` and an exact `expectedUpdatedAt` token; the service rechecks draft state, authorization and current version inside the transaction. Domain services repeat authorization using the trusted tenant principal. Publishing also checks the resource's current draft state through an ABAC condition. The configured credential resolver remains fail-closed until a real identity provider/session adapter is installed.

## MongoDB

Migration 0003 creates the `academic_calendars` collection with strict JSON Schema validation and a unique `(tenantId, academicYearCode)` index plus `(tenantId, status, startDate)` query index. The term array is bounded at 16. Migration 0009 creates the strict `academic_calendar_revisions` collection with unique tenant/calendar/version and history lookup indexes. The service enforces unique term codes and non-overlapping periods.

## Not yet implemented

- Restore from historical snapshots, archival and reopen workflows.
- Registration windows, examination windows, holidays and institution-specific date rules.
- Timetable, course offering and enrolment integration.
- Real identity-provider role grants and browser end-to-end/accessibility tests against a configured provider.
- Production replica-set migration/backup/restore verification.

**Status:** Tenant-scoped create/list/read, draft metadata and term updates with optimistic concurrency, publish, immutable version snapshots and transactional outbox events are implemented. The approved ULMS interface supports calendar list/create, draft metadata editing, draft term editing and publish. PR #115 delivered the draft metadata API and editor; all five exact-head CI/security/governance checks passed before merge. Live replica-set HTTP coverage verifies cross-tenant denial, successful metadata/term updates, stale-version rejection, cursor-paginated history and tenant-scoped outbox events; outbox rollback tests verify snapshots roll back with failed mutations. This remains an in-progress module; historical snapshot restore, archival/reopen, institutional date policies and full production acceptance are outstanding.
