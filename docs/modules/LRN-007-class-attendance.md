# LRN-007 — Class attendance management

## Implemented increment

Adds an immutable, versioned attendance-event policy for learner, course offering and scheduled session references. The accepted outcomes are present, absent, late and excused. Event time and recording time must be valid UTC instants, and recording cannot predate the event. Source and idempotency references are explicit and bounded.

Corrections must identify a different prior record, provide a reason and advance the revision. Tenant and actor identity are deliberately excluded from the input contract; the service must derive them from trusted request and authorization context.

## Privacy and integrity boundary

This policy does not collect geolocation, biometric data or device fingerprints. A device check-in source label is not proof of identity or presence. Server-side enrollment/session eligibility, staff permissions and any institution-approved check-in verification must be enforced independently.

## Acceptance still outstanding

- Tenant-scoped MongoDB Native attendance collection, strict validator and unique idempotency/index constraints.
- Trusted tenant, actor, active enrolment, offering and session binding.
- Transactional create/correction workflow with optimistic concurrency, audit and outbox.
- Institution-configurable attendance windows, late thresholds, excused evidence and correction approval.
- Attendance reporting and integration with academic progression/standing.
- Responsive instructor and learner workspaces with accessible roster and correction history.
- Authenticated HTTP, cross-tenant, duplicate/concurrency, replica-set and browser E2E acceptance.

LRN-007 remains **In progress**, not complete. This increment validates event metadata only; it does not persist attendance, prove attendance, authorize a caller or calculate sanctions.
