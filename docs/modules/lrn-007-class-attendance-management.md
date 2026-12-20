# LRN-007 — Class attendance management

**Status:** In progress — policy foundation only.  
**Workstream:** Learning operations.  
**Dependencies:** ACA-005 (active course offerings and sessions), PPL-004 (staff assignment and availability), IAM-003/IAM-004 (trusted authorization).

## Scope

Provide tenant-scoped attendance sessions, roster eligibility, attendance capture, authorized corrections, reporting, and integration with academic records and student support.

## Policy foundation delivered in this increment

The pure evaluateAttendanceRecording policy establishes a deterministic decision boundary for:
- supported statuses: present, late, absent and excused;
- explicit attendance.mark, attendance.correct and attendance.excuse permissions;
- cancellation, pre-session and not-yet-open session restrictions;
- late/backfilled attendance requiring correction permission and a reason;
- changed existing records requiring a reason and optimistic revision match;
- repeated identical statuses returning an idempotent no-op;
- invalid dates, session ranges, statuses and malformed permission values failing closed.

The evaluator is not an authentication, tenant-isolation or persistence boundary. Callers must obtain permissions from the trusted authorization layer and must persist accepted changes through tenant-scoped repositories with transactional audit/outbox evidence.

## Remaining implementation

1. Session and meeting occurrence lifecycle, timezone-safe recurrence and cancellation.
2. Roster derivation from active course offering enrolments; never accept arbitrary student IDs as proof of roster membership.
3. Attendance capture API with trusted actor/tenant context, idempotency key and optimistic concurrency.
4. Correction workflow with reason, actor attribution, immutable before/after history and authorized review.
5. Excuse/absence evidence and accommodation/privacy controls with configurable retention.
6. Aggregate attendance views, threshold rules, student self-service visibility and institutional reporting.
7. Offline capture with tenant-partitioned queue, signed actor context, duplicate suppression and conflict review; stale authorization must be revalidated on sync.
8. The shared Timetabling & attendance workspace now specifies instructor/attendance-officer roster review, status capture, reasoned corrections, history and offline synchronization safeguards; the API-backed roster, bulk actions, accessible interactive controls and live sync state remain outstanding.
9. Replica-set HTTP integration tests for tenant isolation, transaction rollback, audit/outbox, concurrent correction, duplicate delivery and permission denial.
10. WCAG 2.2 keyboard, focus, contrast and screen-reader acceptance.

## Acceptance gates

- Every record is bound to the active tenant, offering, session and roster-eligible student.
- Unauthorized cross-tenant, cross-course and unassigned-staff operations are denied.
- Attendance corrections are attributable, reasoned, version-checked and auditable.
- Session times are stored as instants and rendered using the institution's IANA timezone; ambiguous/nonexistent local times are handled explicitly.
- Bulk capture is atomic or reports per-item outcomes without silent partial success.
- Outbox events are committed in the same transaction as domain changes.
- Offline replay is idempotent and rechecks authorization and session policy.
- Tests run against a MongoDB replica set and include negative authorization paths.
- Frontend supports keyboard and assistive technology; automated scans supplement manual review.

## Research and standards alignment

Use Caliper Analytics only where a well-defined attendance event maps to an institution's approved event profile; do not emit unnecessary personal data. Apply WCAG 2.2 to the workspace. Keep attendance evidence and automated risk flags separate from authoritative academic standing until institutional policy and authorized review permit their use.

References:
- https://standards.1edtech.org/
- https://www.w3.org/TR/WCAG22/
