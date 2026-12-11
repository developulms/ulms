# Student released-results workspace

## Frontend behavior

The Student Workspace now includes a dedicated **My released results** view. It uses the shared authenticated API request client, so the active tenant context and bearer session are applied by the application rather than asking a learner to type a tenant identifier or exposing a student-resource identifier.

The view:

- Requests only the signed-in learner's released-result history.
- Displays immutable snapshots, official release version and timestamp, grading scheme, weighted result, grade and grade point.
- Supports cursor-based history pagination.
- Validates snapshot identifiers, assessment identifiers, release evidence, timestamps, source SHA-256 digests and result bounds before rendering.
- Rejects payloads that expose a student resource identifier.
- Displays explicit unauthorized, unavailable, empty, loading and malformed-response states.
- Remounts when the active tenant changes so results from the previous institution are not retained.

## API integration boundary

The frontend targets `GET /academic/gradebook/me/released-result-history`. The current target API Gradebook controller does not yet expose this route. Until that backend capability is ported and verified, the workspace reports that released results are unavailable and displays no academic data. This UI increment does not claim the student results service is complete.

The API must resolve the student resource exclusively from the verified authenticated principal and active tenant membership. It must never accept a client-supplied student resource ID for this self-service operation. Only formally released, non-revoked, non-superseded immutable snapshots may be returned.
