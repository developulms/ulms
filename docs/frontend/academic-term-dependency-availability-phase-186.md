# Academic term dependency register availability — phase 186

**Status:** implementation prepared on `fix/term-dependency-verified-empty-state`; awaiting pull-request verification.  
**Date:** 2026-12-13.

## Delivered

- Track dependency-register loading, ready, unauthorized and unavailable states explicitly.
- Show “No dependencies registered” only after the tenant-scoped dependency API returns a response that passes calendar/term-bound contract validation.
- Render a distinct unavailable or access-denied state when the request fails or the response is malformed; never imply that the term has no dependencies.
- Disable new dependency registration until the current term's register has been verified.
- Keep existing tenant scoping, term lifecycle restrictions, release-reason validation and immutable audit behavior.
- After registration or release, report success only when the register refresh succeeds; otherwise state that the mutation was accepted but the displayed register could not be refreshed.

## Scope boundary

This phase improves the frontend truthfulness of term-dependency management. It does not create automatic domain integrations for timetable, finance, attendance or other dependency types; those systems must register their real record IDs through authoritative backend workflows.

## Verification

Run the full web test suite, workspace typecheck, production build, PWA verification, API tests, CodeQL, dependency review and repository-governance checks on the exact PR head before merge.

## Catalogue accounting

This is a reliability correction to the existing academic term dependency workspace. It does not change canonical module totals or claim all academic calendar and term governance capabilities are complete.
