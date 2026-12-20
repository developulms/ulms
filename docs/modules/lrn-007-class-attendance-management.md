# LRN-007 — Class attendance management

**Status:** In progress — policy foundation only.  
**Dependencies:** ACA-005 (active course offerings and sessions), PPL-004 (staff assignment and availability), IAM-003/IAM-004 (trusted authorization).

## Scope

Tenant-scoped attendance sessions, roster eligibility, attendance capture, authorized corrections, reporting, and integration with academic records and student support.

## Delivered in this increment

A pure `evaluateAttendanceRecording` policy covers supported statuses (present, late, absent, excused), explicit mark/correct/excuse permissions, cancellation and pre-session restrictions, late backfill, correction reasons, optimistic revision conflicts, idempotent no-ops and fail-closed input validation.

This policy does not authenticate actors, establish tenant context, verify roster membership or persist records. Callers must obtain permissions from trusted authorization and persist changes using tenant-scoped repositories with transactional audit/outbox evidence.

## Remaining implementation

1. Session/meeting lifecycle, timezone-safe recurrence and cancellation.
2. Roster derivation from active course enrolments; arbitrary student IDs are not proof of eligibility.
3. Attendance API using trusted actor/tenant context, idempotency keys and optimistic concurrency.
4. Correction workflow with actor attribution, immutable before/after history and authorized review.
5. Excuse evidence, accommodations, privacy and configurable retention.
6. Aggregate views, thresholds, student self-service and institutional reporting.
7. Offline capture with tenant-partitioned queue, duplicate suppression, conflict review and authorization revalidation on sync.
8. Responsive, accessible instructor and student workspaces.
9. Replica-set HTTP integration tests for tenant isolation, rollback, audit/outbox, concurrent corrections and duplicate delivery.
10. WCAG 2.2 keyboard, focus, contrast and screen-reader acceptance.

## Acceptance gates

- Every record is bound to the active tenant, offering, session and roster-eligible student.
- Cross-tenant, cross-course and unassigned-staff operations are denied.
- Corrections are attributable, reasoned, version-checked and auditable.
- Session instants are rendered using the institution IANA timezone; ambiguous/nonexistent local times are explicit.
- Bulk capture is atomic or reports per-item outcomes without silent partial success.
- Outbox events commit with domain changes.
- Offline replay is idempotent and rechecks authorization.
- Integration tests run against a MongoDB replica set.
- Frontend supports keyboard and assistive technology.

## Research alignment

Map approved attendance events to 1EdTech Caliper only where useful and minimize personal data. Keep attendance evidence and automated risk flags separate from authoritative academic standing until institutional policy and authorized review permit their use.

References: https://standards.1edtech.org/ ; https://www.w3.org/TR/WCAG22/
