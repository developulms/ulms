# Student released-results workspace

## Frontend behavior

The Student Workspace includes a dedicated **My released results** view. It uses the shared authenticated API request client, so the active tenant context and bearer session are applied by the application rather than asking a learner to type a tenant identifier or exposing a student-resource identifier.

The view:

- Requests only the signed-in learner's currently released result history.
- Displays immutable snapshots, official release version and timestamp, grading scheme, weighted result, grade and grade point.
- Supports cursor-based history pagination, search, sorting, summary metrics, print and CSV export.
- Validates snapshot identifiers, assessment identifiers, release evidence, timestamps, source SHA-256 digests and result bounds before rendering.
- Accepts valid opaque tenant course-offering and enrollment identifiers; snapshot and release event identifiers remain UUID-validated.
- Rejects payloads that expose a student resource identifier.
- Displays explicit unauthorized, unavailable, empty, loading and malformed-response states.
- Remounts when the active tenant changes so results from the previous institution are not retained.

## API integration

The workspace targets `GET /academic/gradebook/me/released-result-history`. The Phase 154 implementation is merged into `main` and its replica-set HTTP integration tests passed in CI.

The API requires the authenticated principal to have an active student role and rechecks the corresponding `tenant_memberships` document inside the same MongoDB transaction as the history read. It then resolves exactly one active account-to-student link from `tenant_student_identity_links` and verifies that the linked student record is active in the same tenant. The route does not accept a student identifier from query parameters, path parameters or request body.

Institutional release decisions use an append-only RELEASE / SUPERSEDE / REVOKE event ledger. A release is all-or-nothing: the immutable snapshot must match the current active enrollment roster, every linked student resource must be active, and every enrollment must have exactly one active identity link whose account retains an active student membership in the tenant. A supersession points to a new snapshot; revocation targets the exact current snapshot. The current-state projection, integrity-protected decision event and transactional outbox event commit together. Student history includes only snapshots matching the current RELEASED state and returns only the learner's own enrollment rows.

Identity links are created and revoked through separately permissioned institutional routes. Membership or link revocation is enforced on the next history request; the browser never supplies a student identifier. The broader student account-provisioning and lifecycle UI remains a separate implementation requirement.
