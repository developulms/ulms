# Phase 219 — Academic calendar policy row-action accessibility

## Scope

Improve identification of repeated actions in the tenant-scoped academic calendar policy register without changing policy lifecycle behavior.

## Changes

- Audit-history actions identify the policy code and version.
- Draft-edit actions identify the policy code and version.
- Publication actions identify the policy code and version.
- Retirement actions identify the policy code and version.
- Existing handlers, server authorization, immutable published versions, reasoned retirement and optimistic-concurrency checks are unchanged.

## Verification

- Added a focused Node regression test for all four accessible names.
- The regression test also verifies that each original action handler remains wired.
- Required exact-head CI, CodeQL, Dependency Review and Repository Governance checks must pass before merge.

## Scope boundary

This is an accessibility improvement to the existing calendar-policy frontend. It does not complete ACA-001, cross-domain dependency adapters, cancellation compensation, live identity-provider browser acceptance or all 91 frontend modules.
