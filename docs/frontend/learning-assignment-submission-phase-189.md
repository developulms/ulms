# Learning assignment and submission workflow — phase 189

## Delivered in this increment

- Tenant-scoped assignment and submission collections with strict MongoDB validators and controlled indexes.
- Migration 0036, registered after migration 0035.
- Authenticated API endpoints for student assignment lists, instructor assignment creation/publication, text submission/resubmission, instructor submission queues and feedback/return decisions.
- Student identity is resolved through the active tenant membership and exactly one active student identity link; submissions require an active enrolment in the assignment's course offering.
- Authorization is enforced at the route and service boundary. Mutations use MongoDB transactions and append durable outbox events.
- React learning workspace is connected to the student portal and learning navigation.

## Explicit scope limits

- This increment supports text responses only. Attachments are not accepted until a secure upload, malware scanning, storage isolation and retention workflow is implemented.
- Instructor assignment creation is permission-gated and verifies the active offering. Until teaching assignments are modelled, only the assignment creator may list and review its submissions; a co-teaching relationship is not yet supported.
- Resubmission is permitted before review; reviewed submissions are immutable. Returning a submission allows a subsequent attempt.
- Pagination, rubric/gradebook integration, plagiarism checks, late-work policies, rich content delivery and offline submission synchronization remain outstanding.
- The student view requires learning.assignment.self.read and learning.assignment.submit; instructor workflows require the corresponding learning.assignment.manage, learning.assignment.read and learning.submission.review permissions. Provision these entitlements through the trusted identity/tenant membership process; the UI does not grant permissions.

## Verification

The migration has a dedicated registry/index test. Repository CI must pass exact-head typecheck, build, API tests, dependency review, governance and CodeQL before merge. This is a first connected learning vertical slice, not completion of the full 91-module learning workstream.
