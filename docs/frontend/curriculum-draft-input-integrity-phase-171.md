# Phase 171 — curriculum draft input integrity

**Status:** implementation committed to `frontend/curriculum-input-integrity`; awaiting automated verification.

## Scope

Harden the existing programme curriculum workspace's draft create/update boundary without changing its approved UI or API routes.

## Delivered

- Adds a pure typed curriculum draft payload builder shared by create and edit operations.
- Validates real calendar dates (including leap-day and month-length correctness) and rejects reversed effective windows.
- Trims and bounds curriculum titles and descriptions.
- Requires 1–500 distinct requirements, each mapped to a currently active course.
- Derives credit values from the active course catalogue rather than trusting editable form values.
- Validates elective group codes and normalizes them to uppercase.
- Produces a minimal API payload and preserves the existing `expectedUpdatedAt` optimistic-concurrency token on draft edits.
- Adds unit and workspace regression tests for invalid dates, title/description bounds, inactive or duplicate courses, elective groups and mutation integration.
- Tightens the curriculum API response contract to reject impossible dates rather than accepting JavaScript date-parser normalization.

## Security and integrity boundary

This is client-side defense-in-depth and does not replace API-side tenant isolation, authorization, course status checks, curriculum version rules or optimistic concurrency. The API remains authoritative. No synthetic academic records are created.

## Acceptance checks

- Invalid draft input is rejected before an API mutation.
- Valid input is normalized into a deterministic payload.
- Course credits come only from the active catalogue response.
- Existing programme selection, curriculum lifecycle and publish/retire controls remain intact.
