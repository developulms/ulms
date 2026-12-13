# Student course registration API availability — Phase 182

## Delivered

- Track eligible-offering availability independently from the student's enrolment-history availability.
- Preserve a valid response when the other resource fails, rather than clearing both workspaces.
- Display an unavailable/unverified state instead of claiming there are no eligible offerings or no enrolment records.
- Render summary counts only for verified API resources; show an em dash while a resource is unverified.
- Disable registration until both offering eligibility and current enrolment history have valid API projections, preventing a partial response from being treated as sufficient duplicate-registration context.
- Keep withdrawal actions limited to records returned by a valid enrolment-history response.
- Add regression coverage for independent resource availability and truthful empty states.

## Scope boundary

This is a frontend reliability and API-state correction. It does not implement waitlists, prerequisite evaluation, fee-hold clearance, timetable-collision checks, registration-period administration, or any other missing authoritative registration rules. Those remain backend-enforced capabilities and must not be represented as operational until implemented and tested.

## Verification

**Completed on 2026-12-13:** PR #411 merged to `main` as `c69b7aebfc2ed7927da8ce0c5ee504354e2404f3`. The exact PR head passed CodeQL (no new alerts), dependency review, workspace install/typecheck/build, full test suite and required governance checks before merge. Post-merge CI, TypeScript analysis and governance checks also passed.

## Catalogue accounting

This is a partial reliability improvement to the existing student course-registration slice. It does not mark the Student Course Registration module complete or change the 91-module catalogue totals.