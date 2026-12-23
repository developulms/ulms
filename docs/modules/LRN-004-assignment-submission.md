# LRN-004 — Assignment creation and submission

**Status:** In progress. Existing API implementation covers assignment lifecycle, text submission/resubmission and instructor review. Full module acceptance is not yet complete.

## Existing API surface
- `GET /learning/assignments`: tenant-scoped assignments for an active offering.
- `POST /learning/assignments`: create a validated draft.
- `POST /learning/assignments/:assignmentId/publish` and `/close`: guarded lifecycle transitions.
- `GET /learning/assignments/me`: assignments for the authenticated student's verified active enrolments and active offerings.
- `POST /learning/assignments/:assignmentId/submissions`: bounded text submissions with active student identity/enrolment and deadline checks; permitted resubmission increments attempt.
- `GET /learning/assignments/:assignmentId/submissions`: creator-only review queue.
- `POST /learning/submissions/:submissionId/review`: feedback and reviewed/returned decision with optimistic concurrency.

Mutations append transactional outbox events. Reviewed submissions are immutable; returned submissions may be resubmitted. Data access uses tenant-bound collection factories and trusted tenant context.

## Remaining acceptance
1. Replica-set HTTP tests for concurrent submission creation, tenant isolation, deadline boundaries, returned/reviewed states and transaction rollback.
2. Unique tenant/assignment/student submission index; prove duplicate races under transaction retries.
3. Attachment pipeline via approved object storage with malware scanning, size/type limits, immutable versions, tenant authorization and retention.
4. Configurable late-submission and approved-extension policy using server time.
5. Rubric/assessment, gradebook handoff and durable notification integration.
6. Learner and instructor responsive workspaces consistent with the ULMS modular multi-card/tabbed design.
7. Accessibility, rate limits, observability, pagination and operational runbooks.

## Security invariants
- Tenant scope derives only from trusted server context.
- Students require active membership, exactly one valid active identity link and active enrolment in the offering.
- Only published assignments accept submissions; expired or inactive assignments reject them.
- Submission and feedback payloads are bounded.
- Reviewed submissions cannot be overwritten; returned submissions can be revised.
- Submission/review events commit with the corresponding state change.
- Only the assignment creator with review permission may review submissions.

## Acceptance checklist
- [ ] Replica-set HTTP tests prove tenant isolation, uniqueness and rollback.
- [ ] Concurrent first submissions cannot create duplicates.
- [ ] Resubmission increments attempt exactly once with attribution.
- [ ] Due dates and extensions are server-authoritative.
- [ ] Reviewed submissions are immutable; returned submissions can be revised.
- [ ] Attachment security and retention controls pass.
- [ ] Learner/instructor workspaces use live authorized APIs.
- [ ] Gradebook and notification integrations consume durable events.
- [ ] OpenAPI, runbooks, tests and catalogue remain synchronized.

Do not mark complete based solely on endpoint presence.
