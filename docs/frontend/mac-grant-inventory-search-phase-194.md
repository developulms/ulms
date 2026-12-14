# MAC grant inventory search and status filters — Phase 194

## Purpose

Improve day-to-day inspection of the protected platform administrator grant inventory without expanding server authority or implying that grant mutation is available.

## Frontend behavior

- Adds accessible search across permission, administrator actor, grant issuer and grant reference.
- Adds explicit ACTIVE, SUSPENDED and REVOKED status filtering.
- Reports the number of matching records against the number of verified records on the current server page.
- Provides a clear-filters action and a distinct no-match state.
- Explicitly discloses that local filters apply only to the current bounded page and do not search unloaded server pages.
- Preserves the existing 25-record API page limit, bearer-only request, omitted browser credentials, no-store caching, recent-MFA authorization boundary, response validation and abort/session guards.
- Does not add grant creation, editing, suspension or revocation controls.

## Validation

A frontend regression test covers accessible search and status controls, current-page-only disclosure, filtered empty state, clear-filters behavior and verified result counts. Exact-head repository governance, dependency review, CodeQL and ULMS continuous integration all completed successfully before merge. PR #439 was squash-merged on 2026-12-14 as commit `0d8494f71762e5988b36fa9716f10e87b19e1693`.

## Scope boundary

This is a usability improvement to the existing read-only MAC grant inventory. It does not complete the platform IAM workstream or change the 91-module roadmap status.
