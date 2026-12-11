# Gradebook assessment workspace

**Status:** Initial frontend/API slice; not full Gradebook delivery.

## Workspace capabilities

- Uses the authenticated ULMS API request path and current active tenant context.
- Loads assessments for a persisted active course offering.
- Shows assessment count, total allocated weight and remaining weight.
- Creates draft assessment definitions with name, description, maximum score, weight and optional due date.
- Lists the offering's assessments and their lifecycle status.
- Opens a draft only after the backend confirms the full assessment weight allocation is exactly 100%.
- Reflects the server-side definition lock after an assessment has been opened.

## API dependencies

- `GET /academic/gradebook/offerings/:courseOfferingId/assessments`
- `POST /academic/gradebook/offerings/:courseOfferingId/assessments`
- `POST /academic/gradebook/offerings/:courseOfferingId/assessments/:assessmentId/open`

The workspace deliberately requires an existing active course-offering identifier. The course-offering administration lifecycle and selector are not yet implemented; no fake or synthetic offering records are created by the frontend.

## Explicitly outstanding

Roster and student identity projection, score entry, submission completeness, moderation, grading schemes, result calculations, immutable snapshots, result publication/release history, student self-service results and full recovered Gradebook workspace parity remain outstanding. The UI must not imply that marking, approval or student publication is available until those APIs and acceptance tests exist.
