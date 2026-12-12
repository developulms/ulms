# Gradebook assessment workspace

**Status:** Active-offering discovery, assessment setup/opening, roster/identity projection, draft score entry, guarded submission, independent moderation, immutable moderation history, controlled returned-work reopening, assessment publication, weighted course-result calculation, course-offering-bound versioned grading-scheme management and live active-scheme grade mapping are connected. Immutable result snapshots, institutional release and full transcript/history lifecycle remain incomplete.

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

## API dependencies

- `GET /academic/gradebook/offerings`
- `GET /academic/gradebook/offerings/:courseOfferingId/assessments`
- `POST /academic/gradebook/offerings/:courseOfferingId/assessments`
- `POST /academic/gradebook/offerings/:courseOfferingId/assessments/:assessmentId/open`
- `POST /academic/gradebook/offerings/:courseOfferingId/assessments/:assessmentId/submit`\n- `POST /academic/gradebook/offerings/:courseOfferingId/assessments/:assessmentId/publish`\n- `GET /academic/gradebook/offerings/:courseOfferingId/results`
- `POST /academic/gradebook/offerings/:courseOfferingId/assessments/:assessmentId/moderate`
- `POST /academic/gradebook/offerings/:courseOfferingId/assessments/:assessmentId/reopen`
- `GET /academic/gradebook/offerings/:courseOfferingId/assessments/:assessmentId/moderation-history`

The workspace does not administer course-offering lifecycle. The selector only discovers offerings already created by the academic domain; tenant scoping, active status, and permissions are enforced server-side. The API returns no tenant identifiers or internal guard metadata. No fake or synthetic offering records are created by the frontend.

## Explicitly outstanding

Course-result calculation now uses only published assessments with exact 100% published weight coverage and complete score coverage for the trusted active roster. It returns privacy-minimized enrollment IDs and weighted percentages. When an explicitly configured active course-offering grading scheme exists, the same transactional calculation validates its bands and maps each percentage to the matching grade and grade point. With no active scheme, results remain percentage-only; no institutional default is inferred. The response includes the active scheme's ID, version, name and bands, and the calculation outbox event records scheme ID/version provenance. Immutable result snapshots, institutional release/supersession/revocation, transcript-grade history and full recovered Gradebook parity remain outstanding. Assessment publication is distinct from institutional result release.


## Course-offering-bound grading scheme registry

- `GET /academic/gradebook/offerings/:courseOfferingId/grading-schemes`
- `POST /academic/gradebook/offerings/:courseOfferingId/grading-schemes`
- `POST /academic/gradebook/offerings/:courseOfferingId/grading-schemes/:gradingSchemeId/activate`
- `POST /academic/gradebook/offerings/:courseOfferingId/grading-schemes/:gradingSchemeId/retire`

The registry stores immutable versions with 2–20 grade bands, unique labels and thresholds, first threshold at 0%, percentage boundaries within 0–100 and grade points within 0–10. Version allocation is protected by a tenant/course/version unique index. A partial unique index allows at most one active scheme per tenant and offering. Activation atomically retires the previous active version and activates a draft; retired versions cannot be edited or reactivated. Reads and writes require separate permissions and append transactional outbox events. The workspace clears scheme state on offering changes and validates every response before rendering.

The live weighted-results calculation applies only the explicitly active scheme for the selected course offering. The UI displays the returned grade and grade point beside the percentage and validates that each grade matches the returned threshold bands. Effective academic-period rules and immutable source-bound result snapshots remain separate follow-up work.
