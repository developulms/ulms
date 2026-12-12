# Student self-service enrolment withdrawal — Phase 161 candidate

## Scope

This phase extends the authenticated Student Portal registration flow with student-initiated withdrawal of the student's own active enrolment. It does not alter the registrar withdrawal workflow.

## API controls

- The API resolves the student resource from the trusted tenant subject, active student membership and exactly one valid active student identity link.
- The student-level ABAC policy requires an active student record; the new self-withdraw permission is distinct from self-read and self-register.
- The enrollment query is scoped by tenant, enrollment resource ID, resolved student resource ID and active status. A client cannot withdraw another student's record.
- Withdrawal requires a canonical expectedUpdatedAt and a 5–500 character reason.
- The state change from active to archived uses optimistic concurrency and is committed with an actor-attributed transactional outbox event.
- Archived history remains readable to the same authenticated student. The active-enrollment partial unique index permits a later re-registration without deleting the prior record.

## Frontend

The Student Portal's Course Registration workspace now exposes a reasoned withdrawal form for each active enrolment, confirms the exact record and expected version, and retains archived registrations in history.

## Verification boundary

Service and workspace tests plus the MongoDB replica-set HTTP test cover own-record scoping, required reason, optimistic concurrency, archived history, re-registration and outbox provenance.

This phase does not implement academic withdrawal approvals, deadlines, refund/fee calculations, prerequisite reevaluation, waitlist promotion, timetable conflict remediation or appeal workflows. ACA-006 remains In Progress.
