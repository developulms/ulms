# ULMS synchronization conflict resolution — OFF-004

**Status:** In progress. This increment introduces a deterministic course-progress conflict policy on top of the OFF-003 queue contract; it does not yet persist or expose blocked conflicts in a user-facing review workspace.

## Supported policy

- Conflict snapshots must be plain own-data-property objects with bounded course/activity/version identifiers, progress from 0 to 100 and a canonical UTC completion timestamp.
- The initial resolver is intentionally limited to the course-progress domain.
- Different course/activity identities or changed course versions require manual review; the resolver never rebases a learner's progress across a changed course version.
- When the server is already ahead, server state wins. Identical state is converged.
- When local progress is ahead on the same course version, the resolver proposes a monotonic retry payload. It never decrements progress.
- Completion evidence is preserved conservatively. Ambiguous differing completion timestamps require manual review rather than last-write-wins.
- The resolver returns explicit decisions: `converged`, `server-wins`, `retry-local` or `manual-review`.

## Safety boundaries

- A `retry-local` decision is a proposal, not a network request. The caller must create a new idempotency key and submit through the authenticated OFF-003 sender contract.
- No grades, finance records, academic records, attendance, or arbitrary data types are handled by this policy.
- The server remains authoritative and must revalidate tenant, subject, course version and mutation authorization.

## Remaining acceptance

- Persist blocked conflict metadata and connect the resolver to OFF-003's blocked queue lifecycle without exposing mutation payloads to unauthorized callers.
- Add a user-facing review and resolution workspace with clear explanation and explicit confirmation where manual review is required.
- Add server-side version/ETag conflict contracts, audit events and idempotent retry integration.
- Add browser and API integration tests for concurrent progress, changed course versions, completion-time ambiguity, tenant isolation and repeated delivery.
- Validate accessibility and offline/online recovery end-to-end.

**Acceptance statement:** deterministic course-progress policy logic is implemented; OFF-004 remains In Progress until queue integration, user review and server-side acceptance are complete.
