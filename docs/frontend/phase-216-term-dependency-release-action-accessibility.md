# Phase 216 — Academic term dependency release action accessibility

## Change

- Each repeated **Release** control in the academic term dependency register now has a contextual accessible name containing its dependency domain and record identifier.
- The existing release callback, reason validation, confirmation step, mutation-response validation and server-side authorization behavior are unchanged.
- A focused Node regression test guards the accessible name and verifies the release callback remains wired.

## Scope boundary

This is an accessibility improvement to an existing partial academic calendar-governance workflow. It does not complete calendar browser E2E acceptance, downstream dependency adapters, cancellation compensation, trusted identity-provider acceptance, or ACA-001 / any canonical module.

## Validation

The change is submitted for exact-head ULMS CI, TypeScript/build, frontend tests, CodeQL, Dependency Review and Repository Governance. No test result is claimed until GitHub reports it.
