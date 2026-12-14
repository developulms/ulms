# Learning assignment and submission workflow

## Scope delivered in this increment

The learning vertical slice adds tenant-scoped assignment creation/publication, student assignment discovery from the authenticated student identity and active course enrolments, text submission and resubmission, instructor submission review, and feedback/return for revision.

- API module: `services/api/src/learning`, registered in `AppModule`.
- Frontend: `apps/web/src/LearningWorkspace.tsx`, routed through Learning Spaces and Student Workspace.
- Persistence: migration `0036`, with strict MongoDB validators and tenant-prefixed indexes.
- Events: assignment creation/publication, submission, and review append durable outbox records inside the same transaction.
- Authorization: route-level permission requirements and service-level tenant-bound policy checks.

## Permission contract

Trusted authenticated principals need the relevant permissions issued by the institution's identity/entitlement administration:

- `learning.assignment.self.read`
- `learning.assignment.read`
- `learning.assignment.manage`
- `learning.assignment.submit`
- `learning.submission.review`

A student also needs an active tenant membership with the student role and exactly one valid active student identity link. Submission additionally requires an active enrolment in the assignment's course offering.

## Lifecycle and safeguards

Assignments are created as drafts and explicitly published. Only published assignments accept submissions; closed assignments remain visible in student history but cannot be submitted. Text responses are bounded to 50,000 characters. A student can resubmit while the submission is submitted or returned; a reviewed submission cannot be silently overwritten. Instructor review requires feedback and an expected update timestamp, preventing stale concurrent review. Course offering and student identity are checked server-side; tenant ownership is injected by the tenant-scoped collection boundary. Outbox events are committed transactionally with each mutation.

## Explicitly not claimed complete

This is a first operational slice, not the entire Learning & Teaching workstream. File attachments, plagiarism/originality integrations, rubrics, marking criteria, grading/gradebook hand-off, peer review, group work, quizzes, learning content delivery, discussion forums, attendance, due-date extension/late-penalty policy, accessibility/SCORM/LTI integrations, notifications, and richer course-space navigation remain separate deliverables. The API permission names must be provisioned by the institution's trusted identity/entitlement source before users can invoke the routes. Replica-set HTTP integration tests and exact-head CI must pass before this increment is merged.


## Active-offering visibility hardening

Student assignment discovery resolves the active course-offering registry entries for the student's active enrolments before querying published or closed assignments. An active enrolment record alone is not treated as proof that its parent course offering remains active. If the offering is archived, cancelled or otherwise inactive, its assignments are excluded. Regression coverage verifies both the inactive-offering exclusion and the active-offering query boundary.

This does not change the workflow's stated limits: submissions remain text-only; instructor ownership remains creator-restricted; teaching-assignment delegation, file uploads, rubrics, gradebook hand-off, late-work policy and offline synchronization remain outstanding.


## Student deadline awareness

The student assignment list marks assignments whose server-provided due date has passed and suppresses their submission/resubmission form. The submit handler rechecks the currently loaded assignment before issuing a request, while the API remains authoritative and rejects late submissions independently. The UI and server use the same strict-after-deadline boundary. No late-work exception, extension, grace period or penalty is implied; those policies remain future work.


## Assignment closure lifecycle

Instructors with the tenant-scoped `learning.assignment.manage` permission can close a published assignment from the offering assignment list. The API re-reads the assignment in a MongoDB transaction, permits only the published-to-closed transition, uses the current `updatedAt` value for compare-and-set concurrency protection, and appends `learning.assignment.closed` to the transactional outbox. Closed assignments remain visible to enrolled students as historical work but are not accepted by the submission endpoint. The frontend validates the close response and refreshed offering list before reporting the result. Draft deletion, reopening, scheduled closure and post-deadline exceptions remain outside this increment.
