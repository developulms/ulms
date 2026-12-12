# Gradebook versioned institutional grading schemes — Phase 150

**Status:** Implemented on feature branch; exact-head CI and replica-set acceptance required before merge.  
**Recovered source alignment:** `helloinnovators4/ulms` Phases 50–53.  
**Module:** LRN-005 Gradebook — remains In progress; 91-module counts unchanged.

## Delivered

- Added `GradeSchemeDocument` and validated grade-band types in the current academic domain.
- Added migration 0024 for `academic_grade_schemes`, strict MongoDB JSON schema validation, unique tenant/course-offering/version index, query index and partial unique index enforcing at most one active scheme per tenant/course offering.
- Added separate permissioned APIs to list, create, activate and retire course-offering-bound scheme versions.
- Scheme creation validates 2–20 grade bands, unique labels and thresholds, 0–100 threshold range, first threshold at 0%, and grade points in 0–10. Bands are sorted by minimum percentage. No update/delete endpoints exist.
- Scheme version allocation is performed inside a transaction after the active course-offering guard write; the unique index prevents duplicate tenant/offering/version values under concurrency.
- Activation atomically retires the previous active scheme and activates the selected draft. Retirement only applies to the active scheme. Lifecycle writes append transactional outbox events.
- The weighted course-results calculation resolves the active scheme within the same tenant/offering transaction and maps each result to the highest threshold not exceeding its percentage. The response includes scheme ID, version, name, mapped grade and grade point. Without an active scheme, results remain percentage-only.
- Connected the Gradebook Grading schemes tab to list, create, activate and retire operations, with strict response validation, confirmation for lifecycle transitions and state clearing when the offering changes.
- Updated the Results tab to display grade and grade point only when the API confirms an active scheme; it continues to identify the result as a live preview and not an official immutable result.

## API

- `GET /academic/gradebook/offerings/:courseOfferingId/grading-schemes`
- `POST /academic/gradebook/offerings/:courseOfferingId/grading-schemes`
- `POST /academic/gradebook/offerings/:courseOfferingId/grading-schemes/:gradingSchemeId/activate`
- `POST /academic/gradebook/offerings/:courseOfferingId/grading-schemes/:gradingSchemeId/retire`
- `GET /academic/gradebook/offerings/:courseOfferingId/results` now returns optional active scheme provenance and mapped grade/grade-point values.

## Verification included

- Service tests: invalid thresholds/labels, version sequencing, activation and retirement, permissions, transaction rollback, and mapped versus percentage-only results.
- Migration test: strict validator, required fields, unique version index, at-most-one-active partial index and idempotent collection creation.
- Frontend contract tests: scheme list validation, mapped result schema, tenant/offering mismatch and over-disclosure rejection.
- Three-member replica-set HTTP acceptance: create/list/activate/map/retire and cross-tenant denial.
- Full workspace install, TypeScript, build, unit tests, integration tests, CodeQL, dependency review and governance are required on the exact PR head.

## Explicitly outstanding

- Immutable academic result snapshots, source input provenance, deterministic canonical hash generation and verification.
- Snapshot history with bounded cursor pagination.
- Institutional RELEASE/SUPERSEDE/REVOKE governance ledger, idempotency, hash chain and release history.
- Student identity provenance, academic result history, released-results self-service and secure export.
- Transcript issuance, GPA/CGPA, credits, classification, appeals/resits and academic progression.
- Full LRN-005 acceptance and broader 91-module frontend completion.

No module is marked complete by this phase. Assessment publication is distinct from official institutional result release.
