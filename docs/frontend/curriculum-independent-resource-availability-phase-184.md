# Curriculum workspace independent resource availability — phase 184

**Status:** implementation prepared on `fix/curriculum-independent-resource-availability`; awaiting pull-request verification.  
**Date:** 2026-12-13.

## Delivered

The programme and curriculum workspace retrieves three distinct prerequisites: active academic programmes, active courses and active faculty. Their requests now settle independently so one failed endpoint does not erase the other successfully validated registries.

- Each registry records its own loading, ready, unauthorized or unavailable state.
- Validated resources are retained independently; malformed or failed resources are not represented as a verified empty list.
- Programme, course and faculty controls are enabled only when the corresponding resource is verified.
- Programme creation requires verified faculty records; curriculum creation and course selection require a verified active course catalogue.
- Programme curriculum history has its own availability state. Failed or unauthorized history is not displayed as a valid empty version list.
- Summary counts display only after their corresponding API response has passed validation.
- Required and total curriculum credit summaries are withheld until the active course catalogue is verified; missing course data is not silently converted to zero credits.
- Existing server-side tenant, permission, versioning and lifecycle rules remain authoritative.

## Scope boundary

This phase improves the reliability of existing programme and curriculum workflows. It does not complete programme progression, student degree audits, prerequisite evaluation, cross-programme credit transfer or the remaining 91-module catalogue.

## Verification

Run the full web test suite, workspace typecheck, production build, PWA verification, API tests, CodeQL, dependency review and repository-governance checks on the exact PR head before merge.

## Catalogue accounting

This is an availability and partial-failure correction. It does not change canonical module totals or claim the Academic Programmes and Curriculum module is complete.
