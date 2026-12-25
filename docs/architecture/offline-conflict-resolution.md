# ULMS synchronization conflict resolution — OFF-004

**Status:** In progress. The policy is connected to the OFF-003 local queue: validated server conflict snapshots can drive safe convergence, monotonic retry with a fresh idempotency key, or a persisted manual-review item. A user-facing workspace, server contract and audit integration remain outstanding.

## Supported policy

- Conflict snapshots must be plain own-data-property objects with bounded course/activity/version identifiers, progress from 0 to 100 and a canonical UTC completion timestamp.
- The initial resolver is intentionally limited to the course-progress domain.
- Different course/activity identities or changed course versions require manual review; the resolver never rebases a learner's progress across a changed course version.
- When the server is already ahead, server state wins. Identical state is converged.
- When local progress is ahead on the same course version, the resolver proposes a monotonic retry payload. It never decrements progress.
- Completion evidence is preserved conservatively. Ambiguous differing completion timestamps require manual review rather than last-write-wins.
- The resolver returns explicit decisions: `converged`, `server-wins`, `retry-local` or `manual-review`.

## Safety boundaries

- A `retry-local` decision is applied to the local queue with a newly generated idempotency key; the sender still must use the authenticated OFF-003 API contract.
- The sender must return a `serverSnapshot` on a `conflict` response. Missing or invalid snapshots fail closed to a blocked item.
- Manual-review items are listed only within the verified tenant and authenticated-subject scope. Resolving one requires an explicit `accept-server` or `retry-local` action; retries receive a fresh idempotency key.
- No grades, finance records, academic records, attendance, or arbitrary data types are handled by this policy.
- The server remains authoritative and must revalidate tenant, subject, course version and mutation authorization.

## Remaining acceptance

- Add a user-facing review workspace and API exposure with clear explanation and explicit confirmation; current review operations are local queue service functions only.
- Add a user-facing review and resolution workspace with clear explanation and explicit confirmation where manual review is required.
- Add server-side version/ETag conflict contracts, audit events and idempotent retry integration.
- Add browser and API integration tests for concurrent progress, changed course versions, completion-time ambiguity, tenant isolation and repeated delivery.
- Validate accessibility and offline/online recovery end-to-end.

**Acceptance statement:** deterministic policy and local queue integration for validated conflict responses are implemented as partial foundations. OFF-004 remains In Progress until authenticated server version/ETag contract, audit events, user-facing review UI, browser/API concurrency tests and accessibility/end-to-end acceptance are complete.
