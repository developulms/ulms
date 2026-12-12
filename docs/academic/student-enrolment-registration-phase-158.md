# Student course enrolment registration and withdrawal — Phase 158

## Scope

Phase 158 connects active student records to active course offerings through the institutional resource registry and adds a dedicated Enrolment workspace. This is a registrar-controlled enrolment slice, not the complete admissions or student lifecycle.

## Offering resource registration

When a course offering is activated, the Course Offering service creates or reactivates a matching `course_offering` institutional resource in the same MongoDB transaction. The registry resource ID is the offering's authoritative ID. Draft offerings do not have an active registry resource.

The institutional resource service independently checks the authoritative `academic_course_offerings` collection and requires status `active` before accepting a new enrolment. A closed, completed, cancelled or draft offering cannot accept registrations, even if a historical registry record remains active.

## Enrolment creation

The existing tenant-scoped resource endpoint accepts an `enrollment` resource only when:
- the request identifies an active `course_offering` parent;
- the authoritative offering document is currently active;
- an explicit `studentResourceId` identifies an active student resource in the same tenant; and
- the student does not already have an active enrolment in that offering.

Migration 0029 adds a unique partial index on tenant, offering and student resource identifiers for active linked enrolments. Archived enrolments are excluded, so a student can re-enrol after a reasoned withdrawal. The API list projection deliberately omits `studentResourceId` and creator internals.

## Withdrawal

Archiving an enrolment requires the current canonical `updatedAt` value and a 5–500 character reason. The service uses optimistic concurrency, updates the resource state and writes actor and reason provenance to the transactional outbox in the same MongoDB transaction. Other resource archival routes remain backward compatible.

## Frontend

The Enrolment navigation item now opens a dedicated registrar workspace. It loads active students and active course offerings, lists active enrolments for the selected offering, registers a student and supports reasoned withdrawal. Frontend contracts bind every enrolment list to the selected offering and reject responses containing student resource identifiers.

## Verification boundary

The phase includes frontend contract tests, institutional resource service tests, migration tests and an extension to the real MongoDB replica-set HTTP integration test covering offering activation/resource registration, active-student registration, duplicate rejection, tenant-scoped listing, reasoned withdrawal, re-enrolment and outbox provenance.

**Verification outcome:** PR #317 merged as `15d038fa219eda5a3ea713356819a4b2dca72c3b` on 12 December 2026 after exact-head TypeScript, production build, all tests including replica-set HTTP integration, CodeQL, dependency review and repository governance passed.

Registration capacity, waitlists, prerequisites, student self-service course selection, cohort/programme rules, tuition/finance holds, timetable collision checks, admissions decisions, applicant document intake and full student lifecycle remain incomplete.
