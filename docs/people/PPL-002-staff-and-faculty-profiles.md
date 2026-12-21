# PPL-002 — Staff and faculty profiles

**Status:** In progress; policy foundation only.  
**Module:** PPL-002  
**Dependencies:** IAM-006, PLT-001  
**Acceptance:** Not verified.

## Delivered in this slice

- Strict allow-list validation for staff profile proposal fields.
- Bounded identifiers and names; control characters and malformed identifiers are rejected.
- Effective-dated staff profiles and affiliations with validated UTC calendar dates.
- Faculty, school, department, research-unit and administrative-unit affiliation types.
- New profile proposals are immutable and always begin in draft status.
- Independent approval evidence requires distinct requester and approver references plus authorization and audit references.
- Explicit rejection of tenant identifiers, password hashes and unsupported sensitive fields at this policy boundary.
- Node test coverage for valid profiles, invalid identifiers, date boundaries, affiliation types, malformed inputs, lifecycle bypass and independent approval.

## Security and scope boundaries

This policy is a pure validation boundary. It does **not** authenticate a caller, establish tenant context, resolve person or organization references, authorize a read/write, persist records, emit an audit event, write an outbox event, or activate a profile. No caller-supplied tenant ID is accepted. These controls must be implemented in the service/controller layer using trusted identity and tenant context.

Names and staff identifiers are personal data. The eventual service must minimize collection, enforce purpose-based access, support retention/correction workflows, and avoid exposing private HR attributes to ordinary faculty workspace users.

## Remaining implementation and acceptance

1. Tenant-scoped staff profile service and controller with trusted tenant context.
2. Resolve personReference through IAM-006 and affiliations through the authoritative academic organization registry; reject inactive or cross-tenant references.
3. Permission catalogue and grants for create/read/update/suspend/reactivate/end, including privileged separation of duties.
4. MongoDB collection validator, tenant-scoped unique staff-number index, affiliation indexes and versioned migration.
5. Transactional profile writes with optimistic concurrency, idempotency, metadata-only audit and transactional outbox.
6. Controlled lifecycle transitions and effective-dated affiliation history; no destructive overwrite of historical records.
7. Dedicated responsive staff/faculty profile workspace integrated into Faculty and MAC/MAD governance where appropriate.
8. Replica-set HTTP tenant-negative, cross-tenant reference, uniqueness-race, rollback and authorization tests.
9. Browser E2E and WCAG 2.2 AA manual/automated acceptance.
10. Operator documentation, retention controls and production deployment evidence.

PPL-002 remains **Not verified** until the complete module acceptance criteria pass. A policy and its unit tests are not a complete staff-management module.
