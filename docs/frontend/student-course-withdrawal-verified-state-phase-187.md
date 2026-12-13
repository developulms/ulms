# Student course withdrawal verified-state guard — phase 187

**Status:** implementation prepared on `fix/student-withdrawal-verified-state-guard`; awaiting pull-request verification.  
**Date:** 2026-12-13.

## Delivered

- Disable withdrawal actions while the enrolment history is loading or has not returned a validated response.
- Prevent a withdrawal form from being submitted if the authoritative student enrolment list is no longer in its verified-ready state.
- Reconcile the selected withdrawal target against the latest verified enrolment snapshot before submitting.
- Reject stale modal snapshots when the enrolment is no longer active or its optimistic-concurrency timestamp has changed.
- Preserve the backend's expected-updated-at concurrency check, server-side student identity resolution, tenant authorization, reason validation and audit trail.
- Add regression coverage for readiness gating and stale target rejection.

## Scope boundary

This phase protects the existing student self-service withdrawal action against stale or unverified frontend state. It does not add waitlists, prerequisite evaluation, fee-hold clearance, timetable-collision checks or other missing registration policy capabilities.

## Verification

Run the full web test suite, workspace typecheck, production build, PWA verification, API tests, CodeQL, dependency review and repository-governance checks on the exact PR head before merge.

## Catalogue accounting

This is a safety correction to the existing student course registration workflow. It does not change canonical module totals or claim the Student Admission and Enrollment module complete.
