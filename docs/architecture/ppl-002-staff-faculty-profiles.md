# PPL-002 — Staff and faculty profiles

## Scope of this increment

Adds a pure domain policy for staff profile normalization, employment lifecycle dates, organizational affiliations and a deliberately allowlisted directory projection. It is an incremental foundation only; PPL-002 remains incomplete.

## Contract

Profiles carry a stable staff identifier, display name, optional employee number and job title, employment status, date-only lifecycle dates and zero or more organizational affiliations. Employment statuses are draft, active, on leave, suspended and ended. Active profiles require a start date; ended profiles require an end date; other statuses cannot carry an end date. Date ranges are calendar-date validated and cannot be reversed.

Each organization unit may appear once per profile and at most one affiliation may be primary. Affiliation date ranges are independently validated. Normalized profiles and nested affiliations are immutable.

The directory projection exposes only explicitly selected profile attributes. Employee number is omitted by default; email, payroll, credentials and other undeclared fields are never copied into the projection.

## Security and integration boundaries

This helper is not an authorization boundary. Tenant ownership, staff identity provisioning, organization-unit existence, field-level permission checks, persistence, audit and API access must be enforced by trusted server-side services. Do not return private profile fields merely because this projection exists.

## Acceptance work remaining

1. Bind every profile and affiliation to trusted tenant context and verify organizational references within that tenant.
2. Persist profile lifecycle changes with optimistic concurrency, MongoDB validation/indexes and transactional audit/outbox.
3. Integrate IAM-006 identity provisioning, scoped RBAC/ABAC and field-level privacy policy.
4. Connect the existing Faculty workspace to authenticated profile APIs and administration flows.
5. Add replica-set tenant-isolation, lifecycle, authorization and concurrent-update acceptance tests.

## Tests

The staff-profile-policy.test.mjs suite covers lifecycle invariants, date validation, affiliation constraints, immutable normalization and privacy-conscious directory projection.
