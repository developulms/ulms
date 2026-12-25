# ULMS durable offline synchronization — OFF-003

**Status:** In progress. This delivery slice supplies a bounded browser-side mutation queue. It does not claim that a production server synchronization endpoint or automatic background synchronization has been enabled.

## Queue contract

- Queue storage is a separate IndexedDB database, `ulms-offline-sync-v1`, with tenant/scope, dispatch-state and creation-order indexes.
- Each mutation is bound to an immutable tenant-and-authenticated-subject scope. The caller must obtain those identifiers from the authenticated application session; this module does not decode or trust client-supplied identity tokens.
- The initial allowlist deliberately supports only `course.progress.record`. It requires course ID, activity ID and integer progress from 0 to 100, with optional canonical UTC completion time and version. Grade publication, finance, personal records and arbitrary payloads are not queued.
- Own enumerable data properties are required; unknown fields, accessors, invalid identifiers and oversized payloads are rejected.
- The queue is capped at 500 pending entries per scope, 16 KiB per payload and seven days of mutation age.

## Dispatch and recovery

- Synchronization is explicit: a caller supplies an authenticated sender adapter. There is no implicit fetch, guessed endpoint or automatic transmission.
- The sender receives the stable mutation ID as an idempotency key and the tenant ID; the server must independently authenticate the request, derive subject/tenant context from trusted credentials and enforce the idempotency contract.
- Mutations are claimed in creation order. A per-claim random lease token fences late responses from workers whose lease expired; abandoned processing leases can be reclaimed by another tab.
- Accepted and duplicate acknowledgements remove a queue entry. Conflict and permanent rejection move it to a blocked state for explicit handling. Transient/transport failures use capped exponential backoff; attempts are bounded to eight.
- The queue exposes status metadata without returning mutation payloads. Scope clearing is explicit and tenant/user-specific.

## Security and operational boundaries

- IndexedDB is browser-local storage, not a trusted security boundary. The server must reauthorize every mutation and must never trust the queue's tenant or subject fields.
- No credentials, access tokens, grades, finance transactions, contact data or arbitrary user content are included in the initial mutation schema.
- The queue is not automatically drained on startup, online events, service-worker events or background sync. An application workflow must opt in and supply a trusted sender adapter.
- Blocked entries are retained for diagnosis and future OFF-004 conflict handling; no silent last-write-wins behavior is implemented.

## Remaining acceptance

- Wire authenticated scope creation into approved course-learning progress workflows and clear the queue on logout, tenant switch and subject change.
- Implement and verify the matching authenticated API endpoint with server-side idempotency persistence, replay handling, tenant isolation and audit/outbox behavior.
- Add browser IndexedDB integration tests for concurrent tabs, lease expiry/fencing, storage failure, ordering, retry exhaustion and scope deletion.
- Add observability for queue age/depth, retry and blocked outcomes without logging payloads or personal data.
- Verify online/offline transitions and synchronization recovery in supported browsers and installed PWA contexts.

**Acceptance statement:** the client-side queue foundation is implemented; OFF-003 remains In Progress until authenticated application integration, server acceptance and browser-level evidence are complete.
