# Gradebook assessment workspace

**Status:** Active-offering discovery, assessment setup/opening, roster/identity projection, draft score entry, guarded submission, independent moderation, immutable moderation history and controlled returned-work reopening are connected; grading and results remain incomplete.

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
- Allows an independent reviewer with a separate permission to approve or return a submitted assessment; the submitter cannot moderate their own submission and a return requires a reason.
- Reads append-only moderation history for approvals, returns and reopenings.
- Allows only the original submitter, with a separate permission and reason, to reopen returned work for correction; the next submission begins a new review cycle.
- Reflects the server-side definition lock after an assessment has been opened.
- Creates immutable tenant-scoped grading scheme versions with contiguous basis-point grade bands, institution-defined grade points and effective dates; the final band includes a 100.00% score.
- Activates one version per scheme code and retires an active version with a mandatory reason and optimistic revision; lifecycle changes append transactional outbox events.

## API dependencies

- `GET /academic/gradebook/grading-schemes`
- `POST /academic/gradebook/grading-schemes`
- `POST /academic/gradebook/grading-schemes/:schemeId/activate`
- `POST /academic/gradebook/grading-schemes/:schemeId/retire`
- `GET /academic/gradebook/offerings`
- `GET /academic/gradebook/offerings/:courseOfferingId/assessments`
- `POST /academic/gradebook/offerings/:courseOfferingId/assessments`
- `POST /academic/gradebook/offerings/:courseOfferingId/assessments/:assessmentId/open`
- `POST /academic/gradebook/offerings/:courseOfferingId/assessments/:assessmentId/submit`
- `POST /academic/gradebook/offerings/:courseOfferingId/assessments/:assessmentId/moderate`
- `POST /academic/gradebook/offerings/:courseOfferingId/assessments/:assessmentId/reopen`
- `GET /academic/gradebook/offerings/:courseOfferingId/assessments/:assessmentId/moderation-history`

The workspace does not administer course-offering lifecycle. The selector only discovers offerings already created by the academic domain; tenant scoping, active status, and permissions are enforced server-side. The API returns no tenant identifiers or internal guard metadata. No fake or synthetic offering records are created by the frontend.

## Explicitly outstanding

Weighted result calculation, immutable result snapshots, controlled publication/release history, student self-service results and full recovered Gradebook workspace parity remain outstanding. Approval and return are now available; they do not publish student results.
