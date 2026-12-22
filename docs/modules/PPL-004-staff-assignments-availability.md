# PPL-004 — Staff assignments and availability

**Status:** In progress — trusted-tenant assignment and availability policy only. Persistence, authorization, approvals, workspace integration and live acceptance remain outstanding.

## Delivered foundation

- `services/api/src/people/staff-assignment-policy.mjs` normalizes effective-dated staff assignments and recurring weekly availability.
- Trusted tenant identity is supplied separately from client payload.
- Strict payload validation rejects unknown fields, accessors and malformed object prototypes.
- Staff and organization identifiers, effective dates, open-ended assignments and inclusive date overlaps are validated.
- IANA timezone identifiers are validated; availability uses ISO weekdays and half-open minute-of-day intervals.
- Adjacent availability slots are allowed; overlapping slots are rejected.
- Conflict evaluation is bounded and returns immutable conflict evidence without selecting winners or mutating assignments.

## Required acceptance

1. Resolve staff and organization references within the trusted tenant.
2. Persist assignments with MongoDB validators, indexes, versioned migrations and optimistic concurrency.
3. Enforce RBAC/ABAC, approval workflows, reasoned changes, audit and transactional outbox.
4. Integrate Faculty/Staff and timetable workspaces with authorized APIs.
5. Apply institutional calendars, workload caps, timezone/DST and date-specific exceptions.
6. Verify tenant isolation and concurrent conflict prevention against a replica set.
7. Complete browser, accessibility, reporting and operational acceptance.

No assignment is persisted or approved by this policy foundation.
