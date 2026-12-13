# Phase 172 — academic calendar and term form integrity

**Status:** implementation submitted for automated verification.

## Delivered
- Adds shared client-side payload validation for calendar creation, metadata edits and term edits.
- Validates calendar codes, names, IANA timezones and strict real calendar dates.
- Requires a valid calendar window and one to fifty terms.
- Validates unique normalized term codes, term names, real dates, calendar containment and non-overlapping term windows.
- Validates optional registration and examination windows as complete date pairs contained within their term.
- Applies the same rules to create, metadata-edit and term-edit requests before any API mutation.
- Adds focused regression tests for invalid dates, duplicate terms, overlap, timezone errors, and date-window boundaries.

## Security and integrity boundary
Client validation is defense-in-depth only. Tenant isolation, authorization, policy constraints, term dependencies, lifecycle rules and concurrency remain authoritative on the API. No calendar or term data is fabricated or seeded.

## Acceptance checks
- Invalid calendar or term drafts are rejected before network mutation.
- Valid values are trimmed and normalized deterministically.
- Metadata edits cannot invalidate existing term boundaries.
- Term edits cannot escape the current calendar window or overlap.
