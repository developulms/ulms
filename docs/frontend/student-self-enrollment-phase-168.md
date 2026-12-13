# Phase 168 — student self-service course registration frontend

**Status:** implementation candidate; required CI validation pending.

## Scope delivered

- Adds a student-facing course registration panel to the existing Student Workspace alongside released-results functionality.
- Loads the authenticated student's eligible active offerings from `GET /academic/enrollments/me/available-offerings`.
- Loads only the authenticated student's enrolment projection from `GET /academic/enrollments/me`.
- Registers through `POST /academic/enrollments/me` using only the selected `courseOfferingId`; the browser never supplies a student identity or student resource identifier.
- Withdraws through `POST /academic/enrollments/me/:enrollmentId/withdraw` with the server-issued `updatedAt` and a reason.
- Reuses the existing strict response contracts and type declarations; does not introduce a duplicate contract owner.
- Adds frontend tests for the API projection boundary and Student Workspace integration.

## Server-enforced guarantees retained

The existing service resolves the authenticated student's active tenant membership and linked student identity. It checks active student status, current published programme curriculum eligibility, registration windows, active offering state, duplicate registration, offering capacity, transactional term dependency registration/release, and audit/outbox events. Withdrawal is scoped to the authenticated student's own active enrolment and requires a reason plus optimistic concurrency token.

The frontend does not duplicate or weaken those rules. It sends no client-selected student ID and treats the server as authoritative.

## Verification

The exact PR commit must pass the repository's required frontend tests, TypeScript/typecheck, production build, PWA verification, dependency review, governance and CodeQL before merge. This UI addition does not imply completion of the wider student lifecycle or all 91 modules.
