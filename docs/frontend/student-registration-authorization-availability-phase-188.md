# Student registration authorization-aware availability — phase 188

**Status:** implementation prepared on `fix/student-registration-authz-availability`; awaiting pull-request verification.  
**Date:** 2026-12-13.

## Delivered

- Preserve separate availability states for eligible offerings and the student's enrolment history.
- Distinguish an explicit API authorization response (HTTP 401/403 mapped by the application request adapter to `AUTH`) from an unavailable service, malformed response or contract-validation failure.
- Render actionable access-denied messages for each protected resource independently.
- Keep a verified resource visible when the other resource is denied or unavailable.
- Continue to gate registration and withdrawal on both required resources being verified and ready.
- Preserve the no-fabricated-empty-state rule: a valid empty response is distinct from authorization denial and service failure.
- Add regression coverage for authorization-aware state classification and user messaging.

## Scope boundary

This phase improves frontend error classification for the existing student registration workflow. It does not change server-side enrollment authorization, eligibility policy, waitlists, prerequisites, fee holds, timetable conflict checks or the remaining 91-module catalogue.

## Verification

Run the full web test suite, workspace typecheck, production build, PWA verification, API tests, CodeQL, dependency review and repository-governance checks on the exact PR head before merge.

## Catalogue accounting

This is a reliability and user-feedback correction to the existing student registration workflow. It does not change canonical module totals or claim Student Admission and Enrollment complete.
