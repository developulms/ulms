# Institutional resource registry bounded-result disclosure — phase 188

**Status:** implementation prepared on `fix/resource-registry-bounded-result-disclosure`; awaiting pull-request verification.  
**Date:** 2026-12-13.

## Delivered

- Clarify that the institutional resource registry count describes records loaded by the current request, not the complete tenant registry.
- When exactly 100 records are returned, disclose that the API has reached its current response limit and does not expose pagination.
- Warn that additional matching records may exist beyond the displayed result set.
- Direct operators to narrow resource type, lifecycle status or search before treating the visible list as complete.
- Add regression coverage for the bounded-result warning.

## Scope boundary

The backend endpoint currently caps a registry response at 100 and does not return a continuation cursor or `hasMore` indicator. This frontend correction avoids implying completeness; it does not add backend pagination or change the endpoint contract.

## Verification

Run the full web test suite, workspace typecheck, production build, PWA verification, API tests, CodeQL, dependency review and repository-governance checks on the exact PR head before merge.

## Catalogue accounting

This is a data-completeness disclosure for the existing institutional resource register. It does not change canonical module totals or claim the institutional records domain is complete.
