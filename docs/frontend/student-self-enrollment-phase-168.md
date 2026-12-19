# Phase 168 — student self-service course registration frontend

**Status:** merged to `main` and CI-verified on 2026-12-13 (PR #382; merge commit `bb71234f70100f7a420b8281f8afc2957e68f9be`).

## Scope delivered

- Integrates a student-facing course registration workspace into the existing Student Portal alongside released-results functionality.
- Loads the authenticated student's eligible active offerings from `GET /academic/enrollments/me/available-offerings`.
- Excludes offerings whose configured capacity is already reached from the available-offerings response; the registration endpoint retains its independent transactional capacity check to protect against concurrent registrations.
- Loads only the authenticated student's enrolment projection from `GET /academic/enrollments/me`.
- Registers through `POST /academic/enrollments/me` using only the selected `courseOfferingId`; the browser never supplies a student identity or student resource identifier.
- Withdraws through `POST /academic/enrollments/me/:enrollmentId/withdraw` with the server-issued `updatedAt` and a reason.
- Reuses the established lifecycle workspace as the single UI owner, preserving offering search, active enrolment status, withdrawn-history visibility, optimistic concurrency and stale-mutation suppression.
- Reuses strict response contracts and adds regression tests for privacy boundaries, composition, history, and lifecycle behavior.

## Server-enforced guarantees retained

The existing service resolves the authenticated student's active tenant membership and linked student identity. It checks active student status, current published programme curriculum eligibility, registration windows, active offering state, duplicate registration, offering capacity, transactional term dependency registration/release, and audit/outbox events. Withdrawal is scoped to the authenticated student's own active enrolment and requires a reason plus optimistic concurrency token.

The frontend does not duplicate or weaken those rules. It sends no client-selected student ID and treats the server as authoritative.

## Explicit remaining registration capabilities

The current registration workflow does not yet expose waitlist management, prerequisite-rule evaluation, fee-hold clearance or timetable-collision checks. Those are not represented as implemented in the UI or roadmap acceptance evidence and must be implemented and enforced by the authoritative registration service before they can be treated as operational.

## Verification

PR #382 passed all four associated GitHub Actions workflows: ULMS continuous integration (including frozen-lockfile install, typecheck, workspace build and tests), repository governance, dependency review and CodeQL. The merge does not imply completion of the wider student lifecycle or all 91 modules.
