# Gradebook authorized student identity projection — Phase 128

## Delivered scope

- Added migration `0021` to extend the strict tenant resource registry with an optional `studentResourceId` field and a partial tenant-scoped enrollment identity lookup index.
- Enrollment registration must reference its course offering and may include an explicit student resource reference. The Institutional Resource Registry workspace requires the course-offering parent when registering an enrollment. The API accepts that field only for enrollment records and verifies that the referenced student is active in the same trusted tenant context inside the registration transaction.
- The Institutional Resource Registry workspace exposes this optional link only when registering an enrollment and validates the student resource identifier before submission. The link does not itself grant identity disclosure.
- Student resource archival is blocked while an active enrollment explicitly links that student.
- Added `GET /academic/gradebook/offerings/:courseOfferingId/enrollment-identities`, guarded by the separate `academic.gradebook.identity.read` permission.
- The endpoint rechecks active course-offering access inside a MongoDB transaction, reads bounded active enrollments, resolves only explicit student links, and returns a minimal projection (`enrollmentId`, student resource ID and display name). Unlinked enrollments return a null identity. A stale/archived/missing linked student causes the entire projection to fail closed.
- The identity read emits an actor-attributed transactional outbox event with enrollment and linked-identity counts.
- Connected the Gradebook roster workspace to the separate identity endpoint. Users can request roster membership and student identity projection independently; the UI validates the response strictly and displays identity fields only after the identity request succeeds.
- Student identity fields are never inferred from enrollment identifiers. Score entry remains unavailable until its own endpoint, permission and validation contract exist.

## Verification coverage added

- Migration ordering, strict validator extension, optional link field and tenant-scoped partial index.
- Resource service tests for invalid resource types, missing/inactive student references, successful explicit linking, audit payload and student archival protection.
- Gradebook service tests for separate identity permission, same-tenant student lookup, linked/unlinked enrollment projections, transactional audit, stale-link fail-closed behavior and over-limit rejection.
- Frontend contract tests reject duplicate IDs, malformed fields, over-disclosing identity properties and oversized pages; registry payload/response tests cover explicit enrollment link constraints.
- Gradebook route coverage test asserts the separate identity route is present.

## Security and lifecycle boundaries

- This projection does not add student admission, enrollment creation/withdrawal, transfer, suspension or lifecycle coordination. Existing enrollment references must still be provisioned by a trusted enrollment lifecycle service.
- The student display name is personal data; the separate permission must be granted only to authorized academic staff roles and audited by policy.
- Student identifiers and display names are the only projected identity attributes. Email, phone, government identifiers, credentials and other profile data are not returned.
- Student archival is blocked while an active enrollment references the student, preventing the identity projection from silently losing an active link.
- The enrollment lifecycle concurrency protocol documented in recovered Phase 87 remains an open dependency.

## Status

This phase delivers explicit student linking and identity display only. It does not deliver score entry, moderation, grading schemes, weighted result calculation, snapshots, controlled publication or release history. The 91-module catalogue and overall module completion counts are unchanged.
