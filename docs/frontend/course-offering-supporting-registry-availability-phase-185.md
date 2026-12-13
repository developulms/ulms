# Course catalogue and offering supporting-registry availability — phase 185

**Status:** implementation prepared on `fix/course-offering-supporting-registry-availability`; awaiting pull-request verification.  
**Date:** 2026-12-13.

## Delivered

The course and course-offering workspace now distinguishes its core registries from supporting academic references.

- Course catalogue and course-offering responses are validated independently from calendar and organization data.
- A calendar or organization hierarchy failure no longer discards a successfully validated course catalogue or offering register.
- The workspace continues to display core course/offering data when the supporting registries are unavailable, with an explicit warning.
- Course creation/editing is gated on a verified organization hierarchy.
- New offering creation is gated on verified published calendars and organizations; offering editing requires the verified organization hierarchy.
- Existing open forms also re-check supporting-registry readiness at submit time, so a failed refresh cannot leave a stale enabled action.
- Course department labels do not invent organization names when the organization registry is unavailable.
- Existing server-side tenant, course, calendar, organization and offering lifecycle validations remain authoritative.

## Scope boundary

This phase improves partial API failure handling for existing course and offering workflows. It does not add timetable scheduling, class sections, capacity/waitlists, attendance, or additional academic lifecycle APIs.

## Verification

Run the full web test suite, workspace typecheck, production build, PWA verification, API tests, CodeQL, dependency review and repository-governance checks on the exact PR head before merge.

## Catalogue accounting

This is a supporting-registry availability correction. It does not change the 91-module catalogue totals or claim the Courses and Course Offerings module complete.
