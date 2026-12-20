# PPL-001 — Tenant-scoped student profile API

## Delivered increment

The API exposes `GET /people/students/:studentId/profile` and `POST /people/students/:studentId/profile`. Both require explicit `people.student-profile.read` or `people.student-profile.write` permissions. The service derives tenant and actor identity exclusively from the trusted request context, resolves the academic student resource ID through the tenant-scoped active student identity-link collection, then verifies that the linked authentication subject has an active membership in that tenant, and uses the tenant collection boundary for all profile and membership reads/writes.

Writes validate legal and preferred names, email, phone and calendar-date birth values; reject unknown fields; use optimistic version checks; and provide request-ID replay protection for the latest accepted write. Profile changes and transactional outbox events commit in the same MongoDB transaction. The collection has a strict JSON Schema validator and tenant/student uniqueness index in migration 0053.

## Data handling

Profile fields are limited to the PPL-001 contract. No profile is exposed by listing an entire collection; callers must request a specific student and pass authorization. Date of birth is stored as a date-only ISO string, not a timestamp. The API does not include credentials, authentication factors, government identifiers or uploaded documents.

## Routes and permissions

- `GET /people/students/:studentId/profile` — `people.student-profile.read`
- `POST /people/students/:studentId/profile` — `people.student-profile.write`

## Frontend integration

The Students navigation destination mounts a tenant-keyed student-profile workspace. It supports explicit student-resource lookup, tenant/student-bound response validation, profile editing, version-aware writes and user-visible permission/version conflict handling. The UI does not treat navigation as authorization; the API remains authoritative.

## Verification

Service and migration regression tests cover tenant-bound membership, validation, version conflicts, request replay, outbox transaction participation, strict schema and index registration. These tests are added but still require execution in CI and authenticated replica-set HTTP acceptance. Permission grants must be provisioned through the tenant authorization lifecycle before tenant users can call the routes.

## Remaining

- Provision the two permissions through tenant role/grant administration.
- Add authenticated replica-set HTTP tests and browser workspace wiring.
- Expand request idempotency to a durable request ledger if the profile workflow requires replay across multiple subsequent profile edits.
- Complete privacy retention, correction and data-subject request policies before production use.
