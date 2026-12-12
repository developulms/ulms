# Gradebook assessment workspace

**Status:** Active-offering discovery, assessment setup/opening, roster/identity projection, draft score entry, guarded submission, independent moderation, immutable moderation history, controlled returned-work reopening, assessment publication, weighted result calculation and course-offering-bound versioned grading-scheme lifecycle/mapping are connected. Immutable result snapshots, institutional release and student history remain incomplete.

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
- `POST /academic/gradebook/offerings/:courseOfferingId/assessments/:assessmentId/submit`\n- `POST /academic/gradebook/offerings/:courseOfferingId/assessments/:assessmentId/publish`\n- `GET /academic/gradebook/offerings/:courseOfferingId/grading-schemes`
- `POST /academic/gradebook/offerings/:courseOfferingId/grading-schemes`
- `POST /academic/gradebook/offerings/:courseOfferingId/grading-schemes/:gradingSchemeId/activate`
- `POST /academic/gradebook/offerings/:courseOfferingId/grading-schemes/:gradingSchemeId/retire`
- `GET /academic/gradebook/offerings/:courseOfferingId/results`
- `POST /academic/gradebook/offerings/:courseOfferingId/assessments/:assessmentId/moderate`
- `POST /academic/gradebook/offerings/:courseOfferingId/assessments/:assessmentId/reopen`
- `GET /academic/gradebook/offerings/:courseOfferingId/assessments/:assessmentId/moderation-history`

The workspace does not administer course-offering lifecycle. The selector only discovers offerings already created by the academic domain; tenant scoping, active status, and permissions are enforced server-side. The API returns no tenant identifiers or internal guard metadata. No fake or synthetic offering records are created by the frontend.

## Explicitly outstanding

Course-result calculation now uses only published assessments with exact 100% published weight coverage and complete score coverage for the trusted active roster. It returns enrollment IDs and weighted percentages only. No grade band is inferred. Course-offering-bound grading schemes and result mapping, immutable snapshots, institutional release/supersession/revocation, student history and full recovered Gradebook parity remain outstanding. Assessment publication is distinct from institutional result release.


## Versioned institutional grading schemes — Phase 150

The Grading schemes tab is API-backed. Schemes are scoped to one active course offering and created as immutable DRAFT versions. Each scheme contains 2–20 bands, unique labels and thresholds, a 0% first threshold, and grade points from 0 to 10. Version allocation is serialized through the course-offering transaction guard and protected by a tenant/offering/version unique index.

Activation is transactional: the previously ACTIVE version becomes RETIRED and the selected DRAFT version becomes ACTIVE in one commit. A partial unique index enforces at most one active scheme per tenant/course offering. Retired versions cannot be silently edited or reactivated. Lifecycle writes append transactional outbox events.

Course-result calculation resolves the active scheme in the same tenant/offering scope and maps each weighted percentage to the highest threshold not exceeding it. The response includes scheme ID/version/name and grade/grade-point mapping. If no active scheme exists, results remain percentage-only with `gradingScheme: null`; no default grade is invented.

This is still a live calculation preview, not an immutable official result. Snapshot provenance, hash verification, official release/supersede/revoke, student history and self-service remain outstanding.
