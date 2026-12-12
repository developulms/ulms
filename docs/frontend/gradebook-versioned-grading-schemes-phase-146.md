# Gradebook versioned grading schemes — Phase 146

**Status:** Implemented on the feature branch; exact-head CI and replica-set acceptance must pass before merge. This is a functional Gradebook slice, not module completion.

## Delivered

- Tenant-scoped immutable grading scheme versions with a stable uppercase code, display name, version number and 2–20 grade bands.
- Band ranges use integer basis points to avoid floating-point boundary ambiguity. The bands must be sorted, contiguous, non-overlapping, unique by grade label and cover the full 0–100% range; the final band includes an exact 100.00% result.
- Grade points are bounded from 0 to 10. The platform does not assume a universal grading scale: an authorized institution must define its own.
- New scheme versions are created as drafts. Version numbers are allocated transactionally per tenant and scheme code.
- Only one version per scheme code may be active. A replacement requires retirement of the current active version first.
- Activation records an explicit effective-from date and actor. Retirement requires a 10–2000 character reason and the current updatedAt revision.
- Strict MongoDB schema validation, unique tenant/code/version and partial unique active-version indexes in migration 0024.
- Create, activate and retire transitions append transactional outbox events. Scheme definitions are never edited in place.
- The Grading schemes tab is connected to list/create/activate/retire APIs and validates the server projection before rendering.
- Added pure frontend band validation, migration tests, service tests and replica-set HTTP coverage for gaps, overlaps, versioning, activation exclusivity, stale retirement, replacement activation and tenant isolation.

## API

- `GET /academic/gradebook/grading-schemes`
- `POST /academic/gradebook/grading-schemes`
- `POST /academic/gradebook/grading-schemes/:schemeId/activate`
- `POST /academic/gradebook/grading-schemes/:schemeId/retire`

Permissions: `academic.gradebook.scheme.read`, `academic.gradebook.scheme.create`, `academic.gradebook.scheme.activate`, `academic.gradebook.scheme.retire`.

## Boundaries and next work

- Grading schemes do not calculate grades by themselves. The next slice must bind approved assessment scores to the selected active scheme, preserve calculation inputs and source revisions, and create immutable result snapshots.
- Student publication/release, supersession/revocation, transcript integration and student self-service results remain separate pending workflows.
- The 91-module catalogue and module completion counts are unchanged. Gradebook (LRN-005) is not complete.
