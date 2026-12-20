# ACA-008 — Timetable and room scheduling (conflict-engine increment)

## Implemented

The first scheduling increment adds a deterministic weekly schedule conflict engine for a single academic term. It validates schedule identifiers, ISO weekdays, minute-of-day intervals and resource lists, then detects overlapping reservations for shared rooms, staff and cohorts.

Intervals use half-open semantics: a class ending at 10:00 and another beginning at 10:00 do not conflict. Conflict output includes the exact overlap and the shared resource identities, sorted deterministically.

## Remaining acceptance work

This increment does not yet persist schedules or expose authenticated scheduling APIs. ACA-008 still requires tenant-scoped timetable storage, trusted tenant context, authorized CRUD and publication workflows, timezone-aware calendar integration, room/staff/cohort resource validation against institutional records, transactional audit/outbox events, concurrency-safe reservation, frontend timetable editor/calendar, and replica-set HTTP tenant-isolation and collision-race acceptance tests.

The programme catalogue remains unchanged; this utility is not module completion.
