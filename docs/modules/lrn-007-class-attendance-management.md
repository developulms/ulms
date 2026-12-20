# LRN-007 — Class attendance management

**Status:** In progress — deterministic policy foundation only.  
**Workstream:** Learning operations.  
**Dependencies:** ACA-005 (active course offerings and sessions), PPL-004 (staff assignment and availability), IAM-003/IAM-004 (trusted authorization).

## Delivered in this increment

A pure `evaluateAttendanceRecording` policy and focused tests establish:
- present, late, absent and excused statuses;
- distinct `attendance.mark`, `attendance.correct` and `attendance.excuse` permissions;
- fail-closed validation of dates, session ranges, statuses and permission values;
- cancelled-session and pre-session rejection;
- reasoned, permissioned late backfill and corrections;
- optimistic revision matching for changed existing records;
- idempotent no-op for repeated identical statuses.

This policy does not authenticate actors, establish tenant context, check roster eligibility or persist records.

## Remaining implementation

1. Session/meeting lifecycle, recurrence, timezone-safe scheduling and cancellation.
2. Roster derivation from active course offering enrolments; never trust arbitrary student IDs.
3. Tenant-scoped API using trusted actor/tenant context, idempotency keys and optimistic concurrency.
4. Correction workflow with actor attribution, immutable before/after history and authorized review.
5. Excuse evidence, accommodations, privacy and retention.
6. Aggregate attendance views, thresholds, student self-service and institutional reporting.
7. Offline capture with tenant-partitioned queue, duplicate suppression, conflict review and authorization revalidation on sync.
8. Responsive instructor and student workspaces with accessible roster, bulk actions, filters, correction history and sync state.
9. MongoDB replica-set HTTP integration tests for tenant isolation, rollback, audit/outbox, concurrent correction and duplicate delivery.
10. WCAG 2.2 keyboard, focus, contrast and screen-reader acceptance.

## Acceptance gates

- Every attendance record binds to tenant, offering, session and roster-eligible student.
- Cross-tenant, cross-course and unassigned-staff operations are denied.
- Corrections are attributable, reasoned, revision-checked and audited.
- Instants are stored in UTC and displayed using the institution's IANA timezone; ambiguous/nonexistent local times are explicit.
- Bulk writes are atomic or expose explicit per-item outcomes; no silent partial success.
- Outbox events commit with domain changes.
- Offline replay is idempotent and rechecks authorization and session policy.
- Tests run against a replica set and include negative authorization paths.
- Frontend passes automated and manual accessibility checks.

## Standards alignment

Map well-defined attendance events to institution-approved Caliper profiles only where useful; minimize personal data. Keep attendance-derived risk indicators separate from authoritative academic standing until institutional policy and authorized review permit their use.

References:
- https://standards.1edtech.org/
- https://www.w3.org/TR/WCAG22/
