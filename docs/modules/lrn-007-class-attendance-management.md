# LRN-007 — Class attendance management

**Status:** In progress — policy foundation, tenant-scoped attendance API and transactional correction-ledger source increment merged; live database and full module acceptance remain outstanding.  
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

## API foundation prepared in the current implementation increment

- Added authenticated tenant-guarded endpoints to create/list attendance sessions, open/close/cancel scheduled sessions, record/correct attendance, and list session records.
- Added strict MongoDB migration `0059` for tenant-owned session and attendance-record collections, with bounded query indexes and a unique session/enrollment record key.
- Session creation validates an active course offering and its canonical `calendarId:termCode` reference, then registers an `attendance` term dependency in the same transaction as the session and outbox event.
- Attendance capture resolves an active enrollment from the tenant resource registry rather than trusting a caller-supplied student ID. It applies the existing mark/correction/absence policy and optimistic record revisions.
- Session and record mutations use tenant-scoped collections and transaction-bound outbox/activity events.
- Merged PR #1159 adds migration `0060` and a tenant-scoped correction ledger containing before/after status, revision numbers, reason, actor and timestamp. The correction row and mutable current-state update are written in the same transaction, so either both commit or neither does.
- Five exact-head workflows passed for PR #1159: ULMS CI, CodeQL, repository governance, dependency review and API container image.
- This is application-level append-only behavior. Production database roles must deny update/delete on the ledger, and no live migration or replica-set HTTP acceptance is claimed.

## Remaining implementation

1. Timezone-safe recurrence, calendar/DST exception handling, attendance sessions for every occurrence and bulk scheduling.
2. Roster derivation from active course offering enrolments; never accept arbitrary student IDs as proof of roster membership.
3. Idempotency keys and durable command replay protection for attendance capture; bulk record APIs and per-item atomicity semantics.
4. Queryable correction-history endpoints, independent review/approval, database-level append-only privileges and retention/legal-hold policy for correction evidence.
5. Excuse/absence evidence and accommodation/privacy controls with configurable retention.
6. Aggregate attendance views, threshold rules, student self-service visibility and institutional reporting.
7. Offline capture with tenant-partitioned queue, signed actor context, duplicate suppression and conflict review; stale authorization must be revalidated on sync.
8. The shared Timetabling & attendance workspace specifies instructor/attendance-officer roster review, status capture, reasoned corrections, history and offline synchronization safeguards; API-backed roster, bulk actions, accessible interactive controls and live sync state remain outstanding.
9. Seed and verify attendance permission catalogue entries; add replica-set HTTP integration tests for tenant isolation, transaction rollback, outbox atomicity, concurrent correction, duplicate delivery and permission denial.
10. Complete instructor/student workspaces, accessible keyboard and screen-reader flows, plus WCAG 2.2 acceptance.

## Acceptance gates

- Every record is bound to the active tenant, offering, session and roster-eligible student.
- Unauthorized cross-tenant, cross-course and unassigned-staff operations are denied.
- Attendance corrections are attributable, reasoned, version-checked and preserved in a tenant-scoped before/after ledger; database permissions prevent ledger mutation or deletion.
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
