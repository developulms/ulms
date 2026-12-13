# Registrar enrolment API availability and refresh integrity — phase 183

**Status:** implementation prepared on `fix/registrar-enrollment-api-availability`; awaiting pull-request verification.  
**Scope:** registrar enrolment frontend reliability.  
**Date:** 2026-12-13.

## Delivered

- Track active-student, active-course-offering and selected-offering enrolment-register availability independently.
- Use settled parallel requests for student and offering prerequisites so one failed endpoint does not erase the other valid response.
- Preserve valid records independently and display explicit unavailable/unverified states for failed or malformed responses.
- Show summary counts only when their corresponding API response has passed contract validation.
- Disable registrar enrolment until student records, active offerings and the selected offering's active enrolment register are all verified.
- Bind verified register state to the currently selected offering so a previous offering's enrolments are not displayed as belonging to a newly selected offering.
- Distinguish a verified empty register from a failed, unauthorized or malformed response; never present an unavailable register as zero active enrolments.
- On refresh, invalidate the previously displayed register, mark it loading, and reload the currently selected offering using the synchronised selected-offering reference.
- Keep existing server-side tenant, active-student, active-offering, duplicate-enrolment, optimistic-concurrency and audit enforcement unchanged.
- Add regression coverage for independent resource availability, truthful empty states, selected-offering binding and refresh revalidation.

## Scope boundary

This phase improves the registrar workspace's handling of partial API failure. It does not implement registration periods, prerequisite evaluation, capacity/waitlists, fee-hold clearance, timetable-collision checks or other missing authoritative registration rules. Those remain backend capabilities and must not be presented as operational until implemented and tested.

## Verification

Run the full workspace typecheck, production build, PWA verification, web/API test suites, CodeQL, dependency review and repository-governance checks on the exact PR head before merge.

## Catalogue accounting

This is a reliability correction to the existing registrar enrolment slice. It does not mark the Student Admission and Enrollment module complete or change the 91-module catalogue totals.
