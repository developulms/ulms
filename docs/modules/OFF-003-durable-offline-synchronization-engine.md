# OFF-003 — Durable offline synchronization engine

**Status:** In progress — durable queue and deterministic synchronization policy foundation only.

## Implemented foundation

- Tenant/user-scoped queue records with stable idempotency keys.
- Strict allowlist of learning progress, discussion draft and assignment draft operations; grade publication, payments and arbitrary operations are not accepted.
- Bounded JSON payload size and recursive rejection of credential/session/secret fields.
- IndexedDB-backed storage with atomic claims, worker leases and lease-owner-checked settlement.
- Successful responses are accepted; 409 responses are retained as conflicts for explicit resolution.
- 401/403 responses are blocked pending authentication/authorization recovery.
- Network, timeout, rate-limit and server failures receive bounded exponential retry, with an eight-attempt limit.
- Queue listing is scoped to the current tenant and user.
- Focused tests cover idempotency, tenant/user isolation, credentials rejection, accepted sends, conflicts, auth blocks, retry budget and worker lease ownership.

## Not yet implemented

- Concrete authenticated API transport and server-side handlers for each allowlisted operation.
- Service-worker/background-sync scheduling and online/offline event orchestration.
- Trusted identity lifecycle integration, session expiry queue policy and explicit user consent.
- Domain-specific conflict resolution UI and merge policies.
- Durable queue size/age limits, quota handling, retention, dead-letter review and user-controlled deletion.
- Audit/outbox correlation, telemetry, retry notifications and operational monitoring.
- Replica-set integration, multi-tab/browser concurrency E2E, offline browser tests and accessibility acceptance.
- End-to-end reconciliation with authoritative server state after replay.

## Security and delivery semantics

The queue stores no authentication credentials. The transport must derive authorization from the current authenticated session and independently enforce tenant and record-level permissions on the server. Idempotency keys are mandatory because network retries can replay a request whose first response was lost. A conflict is never silently overwritten. A blocked request is retained without automatic retries. This is an at-least-once delivery foundation, not an exactly-once guarantee.

## Acceptance gate

OFF-003 remains in progress until concrete server handlers and authenticated transport are integrated, service-worker scheduling and conflict workflows are complete, queue retention/quota controls exist, and exact-head browser, multi-tab, tenant-isolation, security and replica-set tests pass.
