# Admissions reviewer queue search and filters

**Implementation commit:** `747955f6be17b6a8e998a4dc5512a79bda500ccf`  
**Regression-test commit:** `be7a3ca73ba774ef7515297867e42a6e698a47f5`  
**Status:** Implemented; CI verification pending for the current main head.

## Delivered

The admissions reviewer queue now supports combined client-side filtering by:

- Applicant name, contact email, qualification code, or application identifier.
- Admissions intake.
- Application lifecycle status: submitted, under review, accepted, rejected, or withdrawn.

The queue announces the visible-versus-total application count to assistive technology. Filters operate only on the already-authorized application list returned by the tenant-scoped admissions API; they do not broaden server access or alter application state.

## Boundaries

This improves reviewer discovery and triage only. It does not create admission-to-student provisioning, identity linking, course enrolment, or any other backend transaction. Those workflows must be implemented as authoritative, tenant-scoped backend operations before the frontend can safely expose them.

## Verification

A regression test asserts the search fields, intake/status filters, lifecycle options and live result count. The current main-head CI, CodeQL and repository governance checks must pass before this change is treated as verified.
