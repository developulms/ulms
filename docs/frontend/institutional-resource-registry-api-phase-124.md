# Institutional Resource Registry API — Phase 124

## Delivered in this phase

The tenant-scoped registry created by migration 0020 now has an application service and protected HTTP endpoints.

- `GET /academic/resources` lists registered resources for the immutable active tenant context. Filters support resource type, lifecycle status and parent reference; results are capped at 100 and omit the creator identifier.
- `POST /academic/resources` registers an existing resource. It does not create a student, staff member, enrollment or course offering in the owning domain.
- `POST /academic/resources/:resourceType/:resourceId/archive` archives a leaf registry entry only after checking for active children.
- The React workspace is reachable from Academic navigation, supports tenant-scoped listing, filtering, registration and archive requests, and clearly distinguishes registry references from owning domain records.
- Client response validation rejects duplicate identifiers, malformed metadata, creator disclosure and mismatched parent references before rendering.
- All mutations use MongoDB replica-set transactions and append durable outbox events in the same transaction.
- Parent references must resolve to an active resource in the same tenant and satisfy the resource-type relationship matrix.
- Tenant ownership is supplied by `TenantMongoCollectionFactory`; caller-supplied tenant identifiers are not accepted.
- The service returns registry metadata only. It does not expose student identity, grades, contact details or other domain records.

## Permission contract

The endpoints require the exact trusted-principal permissions `academic.resource.read`, `academic.resource.create` and `academic.resource.archive`. They fail closed when a trusted authenticated principal or permission is absent.

## Important boundaries

This is a registry API, not a substitute for domain lifecycle APIs. Resource registration must follow successful creation in its owning domain. The registry alone does not establish enrollment eligibility, course membership, student identity disclosure, or Gradebook roster access. Those require separate domain authorization and audit paths.

## Verification status

The API service/controller and the React registry workspace are committed in this phase branch. Node contract tests and route-coverage tests were added. Required CI verification and merge remain pending until repository checks complete.
