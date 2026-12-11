# Academic frontend response contracts — Phase 114

## Scope

Expand the Phase 113 dependency-free test harness to cover the two current academic frontend API payload boundaries: Gradebook assessment lists and student released-result history pages.

## Changes

- Extract Gradebook assessment-list validation into a browser-compatible module with a TypeScript declaration.
- Extract released-result history validation into a browser-compatible module with a TypeScript declaration.
- Keep the existing React workspaces calling the same validators; this is a testability refactor, not a change to the API contract.
- Add Node built-in tests for valid and malformed payloads, duplicate identifiers, course-offering ownership, pagination metadata, immutable snapshot hashes, grading-scheme metadata, result bounds and exclusion of student resource identifiers.

## Security and integrity

- Treat all API response bodies as untrusted input.
- Reject an assessment list containing another course offering's records.
- Reject malformed release snapshots, hash values, release versions, duplicate snapshots and invalid result values.
- Reject student resource identifiers in released-result response payloads; the server must resolve the student from the authenticated identity and must not expose internal resource identifiers.
- Server-side authorization and tenant-scoped repository queries remain authoritative.

## Remaining frontend test work

These tests validate pure response contracts, not rendered UI interactions. The recovered repository's component tests still need to be adapted to the active request-injection model and current component interfaces. Browser-level accessibility, responsive layout, tenant-switch and sign-in/out tests remain outstanding.
