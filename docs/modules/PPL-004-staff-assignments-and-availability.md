# PPL-004 — Staff assignments and availability

**Module ID:** PPL-004  
**Workstream:** Student, staff and faculty  
**Dependencies:** PPL-002 (staff profile and employment context)  
**Catalogue status:** In progress — deterministic assignment/availability policy foundation implemented; authenticated persistence and complete scheduling remain outstanding.

## Purpose

Record staff work assignments against declared availability while preventing double-booking and respecting tenant ownership. Scheduling decisions must be deterministic, explainable and safe under concurrent requests.

## Implemented foundation

`services/api/src/people/staff-assignment-policy.ts` and `services/api/test/staff-assignment-policy.test.cjs` implement a pure policy increment:

- Tenant, assignment, staff, role and assigning-actor identifiers are validated.
- Assignment intervals use canonical UTC ISO timestamps and require start before end.
- A proposed assignment must fit wholly inside one declared available window.
- Any overlapping unavailable window rejects the proposal.
- Scheduled assignments for the same staff member cannot overlap; half-open intervals allow adjacent assignments.
- Completed/cancelled assignments and other staff members do not create active scheduling conflicts.
- Duplicate assignment IDs, cross-tenant records, malformed records and unsupported fields are rejected.
- Accepted assignments are immutable version-one scheduled values.
- Focused regression tests cover availability containment, unavailable periods, overlap boundaries and tenant isolation.

## Effective-dated assignment and recurring availability foundation

`services/api/src/people/staff-assignment-policy.mjs` and `services/api/test/staff-assignment-policy.test.mjs` add a complementary policy for employment assignment intervals and weekly recurring availability:

- Trusted tenant ID is injected separately; client-supplied tenant fields are rejected.
- Effective dates are validated as real calendar dates, including open-ended assignments.
- IANA timezone identifiers are validated; recurring slots use ISO weekdays and half-open minute intervals local to that timezone.
- Weekly slots are normalized, sorted and checked for overlap; adjacent slots are permitted.
- Effective-date conflict evaluation is bounded, deterministic and immutable, with explicit duplicate-ID detection.
- The policy reports assignment conflicts without selecting winners or mutating assignments.

See [effective-dated availability architecture](../architecture/ppl-004-effective-dated-availability.md).

## Explicitly outstanding

This is a pure policy only. It does not yet provide staff profile/reference resolution, trusted tenant context, role authorization, MongoDB persistence, unique indexes, concurrent reservation serialization, authenticated APIs, transactional audit/outbox, calendar/room/timetable integration, staff self-service UI, notifications, browser accessibility or replica-set HTTP acceptance.

## Core invariants

1. Tenant and staff identity are resolved from trusted server-side context and active PPL-002 records; payload tenant IDs are never trusted for authorization.
2. Availability and assignments are tenant-owned and staff-bound. A query must not combine records from multiple tenants.
3. Scheduling intervals are canonical UTC instants; local display and recurring availability expansion use the tenant's PLT-006 timezone and must account for daylight-saving transitions.
4. A proposed assignment must be wholly covered by one active available interval and must not intersect an unavailable interval.
5. Active scheduled assignments for one staff member cannot overlap. Intervals are half-open, so an assignment ending at 10:00 and another starting at 10:00 are adjacent, not overlapping.
6. Completed and cancelled assignments remain in history but do not block future scheduling.
7. Concurrent assignment attempts must be serialized durably in MongoDB; an in-memory pre-check is not a concurrency guarantee.
8. Create, reschedule and cancel operations require least-privilege permissions, reason/actor evidence and transactional audit/outbox records.
9. Assignment conflicts with teaching timetable, room allocation, leave and institutional working-time policy must be resolved through explicit domain adapters, not hidden assumptions.

## Required next delivery

Resolve active staff/role references, add tenant-scoped persistence and concurrency-safe overlap enforcement, authenticated create/list/reschedule/cancel APIs, audit/outbox integration, staff availability and assignment workspaces, and replica-set tests for cross-tenant isolation, concurrent double-booking, rollback and lifecycle history. Integrate with ACA-008 timetable, leave/absence policy and notifications after their contracts are verified.
