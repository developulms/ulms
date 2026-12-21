# LRN-001 — Course learning workspace access policy

## Implemented increment

This branch adds a deterministic, fail-closed capability evaluator for the course learning workspace.

- Requires matching trusted tenant identity across the subject membership, course and course offering.
- Requires an active tenant membership, active offering and published course.
- Grants learner capabilities only when an active enrollment is confirmed.
- Grants teaching capabilities only when an instructor assignment is confirmed.
- Grants course-administration capabilities only with an explicit course-management permission.
- Separates learner submission from staff assignment-management and submission-review capabilities.
- Rejects malformed, duplicate or unsupported context and returns no capabilities on denial.
- Includes focused tests for tenant mismatch, inactive records, role entitlements and malformed context.

## Integration boundary

This is a policy foundation, not a complete course workspace or authorization middleware. The caller must derive the subject and tenant from verified server-side identity; load membership, enrollment, instructor assignment, course and offering records through tenant-scoped repositories; evaluate the policy on every relevant request; and enforce the returned capabilities at the API boundary. Do not trust role, tenant, enrollment or permission facts supplied by the browser.

The policy does not yet load course content, modules, activities, resources or announcements. It does not implement course navigation, learner progress, instructor authoring, content versioning, search, analytics, offline access or browser UI integration.

## Remaining LRN-001 acceptance

- Integrate with authenticated course-offering and enrollment services.
- Define authoritative instructor-to-offering assignment records and course publication lifecycle.
- Implement tenant-scoped course workspace read APIs and course resource projections.
- Connect the responsive learner/instructor workspace UI to those APIs, including loading, empty, unavailable and error states.
- Add replica-set HTTP tests for cross-tenant denial, enrollment revocation and concurrent course/offering lifecycle changes.
- Add browser E2E and WCAG 2.2 keyboard/screen-reader acceptance.
- Document capability-to-route mapping and audit sensitive staff actions.

**Status:** LRN-001 remains Planned. This increment is not whole-module completion and does not change the canonical catalogue status.
