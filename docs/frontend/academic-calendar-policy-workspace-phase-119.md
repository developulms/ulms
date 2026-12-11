# Academic calendar policy workspace — Phase 119

## Scope

Added a dedicated tenant-scoped academic calendar policy workspace and linked it from academic administration and primary navigation. It is wired to the existing `academic/calendar-policies` API rather than a mock data source.

## Functional coverage

- List up to 100 policy versions and filter by draft, published or retired lifecycle state.
- Create a versioned draft with policy code, IANA timezone, effective period, academic-year boundary, term count/duration/gap rules, registration/examination windows and up to 200 holiday ranges.
- Edit drafts only, preserving immutable policy code and sending the current `updatedAt`/`createdAt` concurrency token.
- Publish drafts through the server's effective-date overlap validation.
- Retire published policies with a required 10–500 character reason and optimistic concurrency token.
- Inspect immutable policy audit events with stable `(occurredAt, _id)` pagination, response validation, duplicate-ID detection and refresh sequencing.

## Security and integrity

- Every API call uses the shared authenticated request client and active tenant header; server permissions remain authoritative.
- No policy records are fabricated or cached as successful writes.
- Published policies cannot be edited; policy-code immutability and lifecycle transitions are enforced by the API.
- Client validation improves input quality but does not replace server-side validation, authorization, effective-date locking or transactional audit/outbox behavior.

## Automated tests

Dependency-free contract tests cover policy-list shape, invalid lifecycle/term rules, audit event shape, stable cursor derivation and duplicate detection across pages.

## Verification

Require exact-head typecheck, production/PWA build, full test suite, CodeQL, dependency review and repository governance before merge.
