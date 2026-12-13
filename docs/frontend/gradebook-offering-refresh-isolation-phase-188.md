# Gradebook offering refresh failure isolation — phase 188

**Status:** merged in PR #418 (2026-12-13); the Gradebook workspace, regression test and this phase record are present on `main`.  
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

PR #418 was merged after its required exact-head checks. The merged regression test verifies the failure branch clears the selected offering and dependent records. This phase is a frontend safety correction, not evidence that the broader Grades and Academic Records workstream is complete.

## Catalogue accounting

This is a stale-selection safety correction to the existing Gradebook workflow. It does not change canonical module totals or claim the Grades and Academic Records workstream is complete.
