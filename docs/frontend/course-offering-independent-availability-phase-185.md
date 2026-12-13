# Course catalogue and offering independent availability — phase 185

**Status:** implementation prepared on `fix/course-offering-independent-core-availability`; awaiting pull-request verification.  
**Date:** 2026-12-13.

## Delivered

- Track active course catalogue and course-offering register availability independently.
- Keep the workspace usable when either primary API returns a verified response, instead of blocking both tabs because the other API failed.
- Show a verified record count only for the corresponding ready registry; display an em dash while loading or when access/data cannot be verified.
- Distinguish a verified empty catalogue/register from unauthorized, unavailable or malformed API responses.
- Keep independently verified course or offering records visible when the other primary registry is unavailable.
- Gate course creation on verified course and organization resources.
- Gate offering creation on verified offering, course, calendar and organization resources.
- Preserve the existing support-registry checks, server-side tenant authorization, lifecycle guards, optimistic concurrency and Gradebook guard revision behavior.

## Scope boundary

This phase corrects partial API failure handling in the existing course and offering workspace. It does not complete timetable/room allocation, instructor assignment, capacity enforcement and waitlists, prerequisite evaluation, fee holds, attendance, or the remaining 91-module catalogue. No missing workflow is presented as operational.

## Verification

Run the full web test suite, workspace typecheck, production build, PWA verification, API tests, CodeQL, dependency review and repository-governance checks on the exact PR head before merge.

## Catalogue accounting

This is a reliability correction to the existing course catalogue and offering lifecycle slice. It does not change canonical module totals or claim the Courses and Course Offerings module is complete.
