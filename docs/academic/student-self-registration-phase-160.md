# Student self-service course registration — Phase 160 candidate

## Scope

This phase adds authenticated student self-service course registration to the existing Student Portal. It is a bounded registration workflow and does not claim to implement the entire enrolment, progression or student lifecycle.

## Identity and authorization

- The API resolves the student resource only from the authenticated tenant subject, an active tenant membership with the student role and exactly one valid active student identity link.
- No student resource identifier is accepted from the browser. The create request contains only the active course-offering identifier.
- The student record must be assigned to an active academic programme with exactly one effective published curriculum version.
- Available offerings are filtered in MongoDB by active status and the effective curriculum course IDs before sorting and applying the 100-item response limit. This prevents unrelated offerings from consuming the bounded result window and hiding eligible courses. Registration independently rechecks curriculum membership inside its transaction.
- The API checks student-level ABAC against the resolved active student resource and uses separate self-read and self-register permissions.
- Missing membership, missing identity links, ambiguous identity links, inactive student records, inactive programmes and missing/ambiguous curriculum versions fail closed.

## Registration lifecycle

- Students can list only active course offerings whose course appears in their effective published programme curriculum, plus their own enrolment history.
- Registration requires an active course-offering document, its active institutional-resource registry record and curriculum membership.
- Offerings may declare a maximum enrolment between 1 and 100000; an omitted or null value means unlimited. Student registration serializes on the offering registry record inside the same MongoDB transaction, then checks the active enrollment count before inserting. Concurrent registrations therefore cannot both consume the final available place. A full offering fails with a conflict and does not create an enrollment or outbox event.
- A unique tenant/offering/student partial index prevents duplicate active registrations. Existing withdrawn/archived enrolments do not prevent a later registration.
- Parent offering and student registry records are version-touched in the same transaction to serialize registration against parent/student archival.
- Enrolment creation and self-history reads write transactional outbox events.
- The response projection omits studentResourceId, tenantId and creator internals.

## Frontend

The Student Portal now includes a Course Registration workspace alongside released results. It lists active offerings, filters by course/term, prevents duplicate registration controls for currently enrolled offerings and displays the authenticated student's own active and archived registration history.

## Query correctness hardening

The available-offerings query applies the curriculum course-ID predicate in the tenant-scoped MongoDB query before sorting and limiting. It does not fetch the first 100 active offerings and then filter them in application memory, which could omit eligible courses whenever unrelated offerings sort ahead of them. A focused service regression test asserts the database predicate.

## Verification outcome

PR #319 merged as 5ebf8a7efc705e2e8fb9a96fefc6449a0dda57eb on 12 December 2026. Exact-head TypeScript, production build, 218 frontend tests, 406 API tests, MongoDB replica-set HTTP integration, CodeQL, Dependency Review and repository governance all passed. The replica-set test covers trusted identity resolution, active membership, ambiguous identity links, ABAC, published curriculum eligibility, forged student-ID rejection, duplicate prevention, tenant isolation, safe projections and outbox provenance.

## Remaining verification boundary

Registration is enforced against the published academic calendar term window in the calendar timezone. Offerings outside the open registration window are rejected by the transactional registration API and omitted from the student available-offerings list. Missing, invalid or incomplete calendar window data fails closed; terms marked completed or cancelled cannot accept registration. Capacity is enforced when an offering configures a maximum, and student-initiated withdrawal requires a reason and optimistic version. Prerequisites, programme rules beyond published-curriculum membership, waitlists, fee/finance holds, timetable collision checks, academic advising and admission-to-student provisioning remain incomplete. ACA-006 remains In Progress; no full-module completion is claimed.
