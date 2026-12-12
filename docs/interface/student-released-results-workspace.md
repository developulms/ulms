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

The workspace targets `GET /academic/gradebook/me/released-result-history`. The Phase 154 candidate implements this route in the Gradebook API.

The API resolves the student resource exclusively from the verified authenticated principal's active tenant-membership attributes (`studentResourceId`), then verifies that the referenced student resource is active in that tenant. The route does not accept a student identifier from query parameters, path parameters or request body.

The institutional release endpoint publishes a complete integrity-verified snapshot only when the snapshot still matches the active enrollment roster and every enrollment has a unique, explicit, active student-resource link. A later release supersedes the earlier current release for that student and offering. Revoked and superseded releases are excluded from student history. Each student response contains only their own enrollment result row, not the class roster.

Tenant membership provisioning must bind the trusted `studentResourceId` attribute to the correct student resource. That identity-binding and account-provisioning lifecycle remains a separate governance requirement; missing or invalid membership binding fails closed.
