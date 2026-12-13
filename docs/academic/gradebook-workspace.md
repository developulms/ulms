# Gradebook assessment workspace

**Status:** Active-offering discovery, assessment setup/opening, roster/identity projection, draft score entry, guarded submission, independent moderation, immutable moderation history, controlled returned-work reopening, assessment publication, weighted course-result calculation, course-offering-bound versioned grading-scheme management, active-scheme grade mapping, append-only integrity-verified result snapshots, institutional release/supersession/revocation and authenticated student released-result history are connected. Transcript issuance, appeals/resits, cross-offering GPA/CGPA, broader enrolment lifecycle and full recovered frontend parity remain incomplete.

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

Course-result calculation now uses only published assessments with exact 100% published weight coverage and complete score coverage for the trusted active roster. It returns enrollment IDs and weighted percentages, and maps grades/grade points only when an active course-offering scheme exists. Without an active scheme, no grade band is inferred. Immutable course-result snapshots with SHA-256 integrity verification and bounded history are connected. Institutional release/supersession/revocation and student released-result history are connected through the API and frontend. Transcript issuance, appeals/resits, cross-offering GPA/CGPA and full recovered Gradebook parity remain outstanding. Assessment publication is distinct from institutional result release.


## Course-offering-bound grading scheme registry

- `GET /academic/gradebook/offerings/:courseOfferingId/grading-schemes`
- `POST /academic/gradebook/offerings/:courseOfferingId/grading-schemes`
- `POST /academic/gradebook/offerings/:courseOfferingId/grading-schemes/:gradingSchemeId/activate`
- `POST /academic/gradebook/offerings/:courseOfferingId/grading-schemes/:gradingSchemeId/retire`

The registry stores immutable versions with 2–20 grade bands, unique labels and thresholds, first threshold at 0%, percentage boundaries within 0–100 and grade points within 0–10. Version allocation is protected by a tenant/course/version unique index. A partial unique index allows at most one active scheme per tenant and offering. Activation atomically retires the previous active version and activates a draft; retired versions cannot be edited or reactivated. Reads and writes require separate permissions and append transactional outbox events. The workspace clears scheme state on offering changes and validates every response before rendering.

The active scheme is now applied to the live percentage preview and its exact version is retained in the result response. Immutable source-bound snapshots and governed institutional release are implemented as separate lifecycle steps.


## Active grading-scheme result mapping — Phase 151

Weighted result calculation now resolves the single ACTIVE grading-scheme version scoped to the current tenant and course offering. It validates stored bands before mapping, chooses the highest `minimumPercentage` threshold not exceeding each rounded weighted percentage, and returns the exact scheme ID/version/name and mapped grade/grade-point for each enrollment. If no active scheme exists, the API continues to return percentages only with `gradingScheme: null`; no institutional scale is inferred.

The Gradebook Results table validates and displays optional grade and grade-point columns only when the active scheme is present. Response validation checks that every displayed mapping agrees with the exact returned band thresholds and provenance. This remains a live preview, not an immutable official result.


## Immutable course-result snapshots

- `POST /academic/gradebook/offerings/:courseOfferingId/results/snapshots`
- `GET /academic/gradebook/offerings/:courseOfferingId/results/snapshots?cursor=:snapshotId`

Snapshot creation freezes the exact published assessment IDs/count, calculated enrollment result rows, active grading-scheme ID/version/name/bands (or null for percentage-only results), actor and creation time. The server computes SHA-256 over the canonical source fields and stores the snapshot in strict tenant-scoped MongoDB collection `academic_gradebook_result_snapshots` (migration 0025). Unique snapshot ID and chronological history indexes are tenant-scoped. The write and outbox event share a transaction.

History is bounded to 50 records per page and verifies each source hash before returning any record. Invalid cursor values are rejected. There are no update/delete routes. The Gradebook Results panel can create snapshots, load history, inspect captured enrollment rows and continue older pages. Snapshot state is invalidated on offering changes. Student identity is not inferred or included.

## Institutional result release and student history — Phase 154 (merged and CI-verified)

The Results workspace now treats official publication as a separate institutional decision after immutable snapshot creation. It reads the effective release state and the append-only decision history, and offers reasoned RELEASE, SUPERSEDE and REVOKE actions. Each action includes a UUID idempotency key; changing the confirmation reason rotates the key, while retrying the same unchanged request reuses it. Older decision history is loaded with a predecessor-linked cursor.

The API requires the active offering, an integrity-verified snapshot, a complete match to the current active enrollment roster, an active student record for each enrollment, exactly one active account-to-student identity link per student, and an active student membership for each linked account. The snapshot creator cannot approve their own release. Event, optimistic current-state projection and transactional outbox event commit together. Event history validates the canonical SHA-256 integrity hash and predecessor chain.

The student self-service route resolves identity only from the authenticated active tenant membership and the explicit identity-link collection inside the history-read transaction. It returns only the learner's own enrollment rows from snapshots that match the current RELEASED state. It does not accept a student identifier from the browser. The frontend validates bounded cursor pagination, rejects duplicate snapshots and cursor loops, clears previously loaded records on authorization/transport/integrity failures, and provides search, sort, print and CSV export for loaded official releases. Printed/exported copies are explicitly not represented as certified transcripts.

Student identity-link administration UI, transcript issuance, appeals/resits, cross-offering GPA/CGPA and broader student/enrollment lifecycle remain separate incomplete work. This phase does not mark Gradebook or the 91-module catalogue complete.


## Registrar student account-link administration — Phase 156 candidate

The Gradebook Roster tab now includes a separately permissioned student account-link status view. It can show an active link, a link whose account membership is no longer active, an unlinked student record, or an enrollment that has no student-record reference. Authorized staff can create a link by entering the exact identity-provider subject ID or revoke an existing/invalid link with a reason. The API validates the account's active student membership in the same tenant and enforces uniqueness; the browser is not trusted to establish identity. Account-link state is cleared when the selected offering or roster is refreshed.

The API returns only the opaque subject ID and link metadata required for administration; it does not return email addresses, credentials or tenant IDs. Student-record linking on the enrollment itself remains a separate upstream lifecycle when the enrollment has no studentResourceId. See [Phase 156 identity-link administration](student-identity-link-administration-phase-156.md).
