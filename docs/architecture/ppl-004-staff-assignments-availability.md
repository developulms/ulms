# PPL-004 — Staff assignments and availability

## Scope

This increment provides a pure policy layer for effective-dated staff assignments and recurring weekly availability. It validates trusted tenant binding, staff and organization identifiers, inclusive date ranges, IANA timezones, ISO weekdays and minute-of-day intervals. It detects effective-date overlaps for assignments belonging to the same staff member and organization unit.

## Policy semantics

- Tenant identity is injected separately from client payload by the trusted service boundary.
- Assignment effective dates are date-only and inclusive. Adjacent date ranges do not overlap.
- An omitted end date represents an open-ended assignment.
- Weekly availability uses ISO weekdays (Monday = 1 through Sunday = 7) and integer minutes from midnight in a validated IANA timezone.
- Availability intervals are half-open: start is included and end is excluded. Adjacent slots are valid; overlapping slots on the same weekday are rejected.
- Conflicts are reported as data for an authorized workflow to review. This policy does not choose winners or mutate assignments.
- Strict payload validation rejects unknown fields, accessors and malformed object prototypes.

## Security and integration boundaries

This module is not a persistence or authorization boundary. Callers must verify staff and organization references within the trusted tenant, enforce RBAC/ABAC and field-level privacy, and persist changes with MongoDB optimistic concurrency plus transactional audit/outbox. Timezone conversion, institutional calendars, workload caps, approvals and actual timetable integration remain separate acceptance work.

## Acceptance work remaining

1. Bind assignments to trusted tenant context and verify staff/organization references.
2. Add MongoDB-native schema validation, indexes, versioned migrations and transaction-backed lifecycle persistence.
3. Enforce scoped permissions, approval rules, audit and transactional outbox.
4. Integrate assignment and availability APIs with Staff/Faculty and timetable workspaces.
5. Add replica-set tenant-isolation/concurrency tests and browser-level acceptance.
