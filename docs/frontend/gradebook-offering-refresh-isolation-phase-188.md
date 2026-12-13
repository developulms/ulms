# Gradebook offering refresh failure isolation — phase 188

**Status:** implementation prepared on `fix/gradebook-clear-selection-on-offering-load-failure`; awaiting pull-request verification.  
**Date:** 2026-12-13.

## Delivered

- When the active course-offering list refresh fails or returns an invalid response, clear the selected offering.
- Reuse the existing selected-offering reset path to invalidate in-flight loads and mutations and clear dependent assessment, roster, score, grading-scheme, result, snapshot and release state.
- Keep the explicit offering-service error visible so the user knows the selection was cleared because the current list could not be verified.
- Prevent a previously selected offering's Gradebook panels from remaining actionable when the latest offering register is unavailable.
- Preserve server-side tenant ownership, offering status and per-operation authorization checks.

## Scope boundary

This phase protects Gradebook against stale client-side selection after an offering-list refresh failure. It does not add new assessment, grading, moderation or release capabilities.

## Verification

Run the full web test suite, workspace typecheck, production build, PWA verification, API tests, CodeQL, dependency review and repository-governance checks on the exact PR head before merge.

## Catalogue accounting

This is a stale-selection safety correction to the existing Gradebook workflow. It does not change canonical module totals or claim the Grades and Academic Records workstream is complete.
