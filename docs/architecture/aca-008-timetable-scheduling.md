# ACA-008 — Timetable and room scheduling (conflict-engine increment)

## Implemented

The first scheduling increment adds a deterministic weekly schedule conflict engine for a single academic term. It validates schedule identifiers, ISO weekdays, minute-of-day intervals and resource lists, then detects overlapping reservations for shared rooms, staff and cohorts.

Intervals use half-open semantics: a class ending at 10:00 and another beginning at 10:00 do not conflict. Conflict output includes the exact overlap and the shared resource identities, sorted deterministically.

## Remaining acceptance work

This increment does not yet persist schedules or expose authenticated scheduling APIs. ACA-008 still requires tenant-scoped timetable storage, trusted tenant context, authorized CRUD and publication workflows, timezone-aware calendar integration, room/staff/cohort resource validation against institutional records, transactional audit/outbox events, concurrency-safe reservation, frontend timetable editor/calendar, and replica-set HTTP tenant-isolation and collision-race acceptance tests.

The programme catalogue remains unchanged; this utility is not module completion.


## Tenant-scoped API increment (2026-12-21)

A follow-on implementation branch adds the first persisted timetable workflow:

- `POST /academic/timetables` creates a draft timetable for a published academic calendar term.
- `GET /academic/timetables` and `GET /academic/timetables/:calendarId/:termCode` provide tenant-scoped reads.
- `PUT /academic/timetables/:calendarId/:termCode` replaces draft slots using an exact optimistic-concurrency timestamp.
- `POST /academic/timetables/:calendarId/:termCode/publish` publishes a draft timetable.
- Timetable aggregate identity is derived server-side from trusted tenant context, calendar and term. The deterministic aggregate key prevents multiple timetable documents for the same tenant/calendar/term.
- Writes use the tenant-scoped MongoDB collection boundary, replica-set transaction wrapper, authorization service and transactional outbox.
- Slot validation enforces bounded payloads, unique slot/resource identifiers, ISO weekdays, valid minute intervals and collision checks for shared room/staff/cohort identifiers.
- The API pins the calendar timezone and refuses writes when the calendar is not published or the term is not scheduled/active.

### Remaining acceptance gaps — do not mark ACA-008 complete

- Verify room, staff and cohort IDs against authoritative tenant resource registries (the current generic institutional resource registry does not yet expose all scheduling resource types).
- Add schedule history/revision and cancellation/archive lifecycle with reason capture.
- Add database-backed race/transaction tests against a MongoDB replica set, including concurrent timetable creation and concurrent updates.
- Add negative cross-tenant HTTP tests for list/get/create/update/publish.
- Add explicit permission seeding/role-policy fixtures for `academic.timetable.read/create/update/publish`.
- Add calendar/term dependency registration and release integration so academic-term cancellation is blocked by a published timetable.
- Add timezone-aware recurring schedule presentation, holidays, daylight-saving transition and date-specific exceptions.
- Add the frontend timetable editor/calendar, resource selectors, conflict visualization, empty/error/loading states and WCAG 2.2 keyboard/screen-reader checks.
- Add operational telemetry and documentation for timetable event delivery and conflict rates.

The follow-on is a draft implementation increment, not a module completion claim. Its PR is stacked on the conflict-engine PR so reviewers can assess the complete change in dependency order.


### Persistence schema and index

Migration `0052` creates `academic_timetables` with strict MongoDB JSON Schema validation, bounded slot/resource arrays, required tenant and lifecycle fields, and a tenant/update-time listing index. It fails closed if the prerequisite academic calendar collection is missing or if an existing timetable collection has a different validator. The migration is registered after migration `0051`; its registry order and schema behavior have a dedicated migration test.
