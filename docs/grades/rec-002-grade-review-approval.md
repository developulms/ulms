# REC-002 — Grade review and approval

## Delivered increment

The Gradebook now exposes a dedicated review-queue endpoint for submitted assessments. Access requires the distinct `academic.gradebook.assessment.review.read` permission in addition to the active tenant/course-offering context. The query returns only submitted assessments, sorts deterministically, enforces a 100-assessment bound and emits a transactional outbox read event. The response omits tenant ownership and internal score-write guard metadata.

The existing moderation workflow remains the decision authority: a reviewer distinct from the submitter may approve or return a submitted assessment; decisions are revision-checked, immutable and auditable. Returned work may be reopened only by its original submitter with a reason. Result publication remains a separate permission-controlled lifecycle.

The Gradebook moderation workspace now refreshes and displays the dedicated review queue rather than relying on the general assessment listing. It reports authorization and load failures without presenting stale queue entries as current.

## Acceptance still outstanding

- Map the review-queue permission and approve/return permissions to institution-approved roles and ABAC conditions.
- Add tenant-configurable approval policy profiles and explicit quorum/exception handling where required by institutional governance.
- Live MongoDB replica-set tenant-isolation and transactional outbox tests.
- Browser accessibility and end-to-end testing across lecturer, reviewer and registrar roles.
- Confirm result publication and appeals workflows satisfy institutional regulations.

REC-002 remains **In progress**, not complete.
