# Academic calendar and term management

## Scope

The first academic domain module provides tenant-scoped academic-year calendars and bounded embedded terms. A calendar stores its year code, display name, IANA timezone, start/end dates, lifecycle status, creator/updater attribution and terms.

Terms are embedded because the term list is bounded (maximum 16) and calendar/term details are normally read and published together. Each term stores code, name, date range and lifecycle status. Unbounded activity history, enrolments and student records remain separate collections.

## Workflows implemented

- Create a draft calendar with validated year code, name, timezone and date range.
- Validate term codes, names, date boundaries, duplicate codes and overlapping periods.
- List calendars within the active tenant.
- Read a calendar by ID within the active tenant.
- Update draft calendar metadata (year code, name, IANA timezone and date range) only with the current canonical `updatedAt` version; every existing term is revalidated against revised date boundaries, and stale writes are rejected by MongoDB compare-and-set.
- Replace terms on a draft calendar only when the caller supplies the current canonical `updatedAt` version; stale writes are rejected with a conflict and the compare-and-set is enforced in MongoDB.
- Publish a draft calendar only when it contains at least one term.
- Record create, term-update and publish events in the transactional outbox in the same MongoDB transaction as the calendar write.

## Authorization

API routes declare separate create/read/update/publish permissions. Term updates require `academic.calendar.update` and an exact `expectedUpdatedAt` token; the service rechecks draft state, authorization and current version inside the transaction. Domain services repeat authorization using the trusted tenant principal. Publishing also checks the resource's current draft state through an ABAC condition. The configured credential resolver remains fail-closed until a real identity provider/session adapter is installed.

## MongoDB

Migration 0003 creates the `academic_calendars` collection with strict JSON Schema validation and a unique `(tenantId, academicYearCode)` index plus `(tenantId, status, startDate)` query index. The term array is bounded at 16. The service enforces unique term codes and non-overlapping periods.

## Not yet implemented

- Version history, archival and reopen workflows.
- Registration windows, examination windows, holidays and institution-specific date rules.
- Timetable, course offering and enrolment integration.
- Browser end-to-end/accessibility tests against a configured identity provider and tenant.
- Production replica-set migration/backup/restore verification.

**Status:** Tenant-scoped create/list/read, draft term replacement with optimistic concurrency, publish and transactional outbox events are implemented. The approved ULMS interface supports calendar list/create, draft term editing and publish. PR #113 adds the draft metadata editor and matching API, pending exact-head CI and merge. Live replica-set HTTP coverage verifies cross-tenant denial, successful term updates, stale-version rejection and tenant-scoped outbox events. This remains an in-progress module; version history, archival/reopen, institutional date policies and full production acceptance are outstanding.
