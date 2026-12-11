# Gradebook response validation and load safety — Phase 109

## Changes

- Treat the Gradebook assessment-list response as untrusted input and validate its envelope, page limit, item identifiers, offering ownership, names, score/weight bounds, lifecycle state and timestamps before rendering.
- Reject duplicate assessment identifiers and records whose course-offering identifier does not match the requested offering.
- Reject malformed responses instead of allowing invalid data to reach calculations or the assessment register.
- Ignore stale asynchronous loads so an earlier response cannot overwrite a more recent offering selection.
- Report successful create/open actions separately when the follow-up register refresh fails; do not imply that the refresh succeeded.

## Security and integrity boundaries

- The API remains authoritative for tenant membership, offering state, authorization, weight constraints and lifecycle transitions.
- Client validation is a defensive display boundary, not a replacement for server-side validation.
- No student identity, tenant identifier, assessment record or credential is persisted by this change.

## Verification

Require exact-head frontend typecheck, production build/PWA verification, tests, CodeQL, dependency review and repository-governance checks before merge.
