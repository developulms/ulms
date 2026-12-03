# Academic calendar and term management

## Scope

The first academic domain module provides tenant-scoped academic-year calendars and bounded embedded terms. A calendar stores its year code, display name, IANA timezone, start/end dates, lifecycle status, creator/updater attribution and terms.

Terms are embedded because the term list is bounded (maximum 16) and calendar/term details are normally read and published together. Each term stores code, name, date range and lifecycle status. Unbounded activity history, enrolments and student records remain separate collections.

## Workflows implemented

- Create a draft calendar with validated year code, name, timezone and date range.
- Validate term codes, names, date boundaries, duplicate codes and overlapping periods.
- List calendars within the active tenant.
- Read a calendar by ID within the active tenant.
- Publish a draft calendar only when it contains at least one term.
- Record create/publish events in the transactional outbox in the same MongoDB transaction as the calendar write.

## Authorization

API routes declare separate create/read/publish permissions. Domain services repeat authorization using the trusted tenant principal. Publishing also checks the resource's current draft state through an ABAC condition. The configured credential resolver remains fail-closed until a real identity provider/session adapter is installed.

## MongoDB

Migration 0003 creates the `academic_calendars` collection with strict JSON Schema validation and a unique `(tenantId, academicYearCode)` index plus `(tenantId, status, startDate)` query index. The term array is bounded at 16. The service enforces unique term codes and non-overlapping periods.

## Not yet implemented

- Academic organizational hierarchy and faculty/department relationships.
- Academic calendar editing, version history, archival and reopen workflows.
- Registration windows, examination windows, holidays and institution-specific date rules.
- Timetable, course offering and enrolment integration.
- UI screens in the approved ULMS interface.
- Real identity provider role grants, end-to-end tests and live replica-set migration validation.

**Status:** Initial API and data model are committed; this is an in-progress module, not a completed or production-verified academic workflow.
