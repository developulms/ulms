# PPL-003 — Academic responsibilities

## Scope of this increment

This change introduces a deterministic domain policy for effective-dated staff responsibility assignments. It is an isolated foundation increment for the 91-module programme; it does not mark PPL-003 complete.

## Contract

An assignment identifies a staff member, organizational unit and stable responsibility key over a date-only effective interval. The start and end dates are inclusive. A null end date represents an open-ended assignment. Calendar dates are validated without local-time conversion.

Two assignments conflict when the same staff member, organizational unit and responsibility key have intersecting effective intervals. Assignments in different organizational units, for different staff members or for different responsibility keys remain independent. Conflict results include the exact intersection and deterministic assignment identifiers.

The policy rejects malformed identifiers, unstable responsibility keys, invalid calendar dates, reversed intervals and duplicate assignment IDs. Normalized records and conflict results are immutable.

## Deliberate boundaries

This increment does not yet provide MongoDB persistence, tenant-scoped repositories, staff/organization existence checks, authenticated APIs, RBAC/ABAC, transactional audit/outbox integration, approval workflows, UI administration or replica-set HTTP acceptance. Callers must not treat this pure policy as authorization or persistence.

## Acceptance work remaining

1. Bind assignment ownership to trusted tenant context and verify staff/unit references in the same tenant.
2. Persist versioned assignments and enforce overlap protection under concurrent writes using MongoDB transactions and suitable indexes.
3. Add authenticated lifecycle APIs, scoped permissions, audit and transactional outbox events.
4. Integrate the staff responsibilities workspace and effective-date UX.
5. Add replica-set tenant-isolation, concurrent overlap and rollback tests.

## Tests

The responsibility-assignments.test.mjs suite covers interval boundaries, open-ended intervals, scope independence, malformed input, duplicate identifiers and deterministic conflict ordering.
