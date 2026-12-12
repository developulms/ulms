# Gradebook assessment workspace

**Status:** Active-offering discovery, assessment setup/opening, roster/identity projection, draft score entry and guarded complete-roster submission are connected; moderation and results remain incomplete.

## Workspace capabilities

- Uses the authenticated ULMS API request path and current active tenant context.
- Discovers up to 100 active course offerings through the authenticated tenant-scoped API and displays a minimal offering ID/code/title projection.
- Allows users to refresh offering discovery; changing the selected offering clears stale assessment and form state.
- Loads assessments for a selected active course offering.
- Shows assessment count, total allocated weight and remaining weight.
- Creates draft assessment definitions with name, description, maximum score, weight and optional due date.
- Lists the offering's assessments and their lifecycle status.
- Opens a draft only after the backend confirms the full assessment weight allocation is exactly 100%.
- Submits an open assessment for moderation only when every active enrollment has one valid saved draft score; the backend bounds the roster at 200, performs the transition transactionally, emits an outbox event and locks further score writes.
- Reflects the server-side definition lock after an assessment has been opened.

## API dependencies

- `GET /academic/gradebook/offerings`
- `GET /academic/gradebook/offerings/:courseOfferingId/assessments`
- `POST /academic/gradebook/offerings/:courseOfferingId/assessments`
- `POST /academic/gradebook/offerings/:courseOfferingId/assessments/:assessmentId/open`
- `POST /academic/gradebook/offerings/:courseOfferingId/assessments/:assessmentId/submit`

The workspace does not administer course-offering lifecycle. The selector only discovers offerings already created by the academic domain; tenant scoping, active status, and permissions are enforced server-side. The API returns no tenant identifiers or internal guard metadata. No fake or synthetic offering records are created by the frontend.

## Explicitly outstanding

Independent moderation decisions, rejected-work reopening, grading schemes, result calculations, immutable result snapshots, controlled publication/release history, student self-service results and full recovered Gradebook workspace parity remain outstanding. The UI must not imply that marking, approval or student publication is available until those APIs and acceptance tests exist.
