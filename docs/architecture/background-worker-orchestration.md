# ULMS background worker and job orchestration

## Current delivery slice: OPS-001 (In progress)

The API already writes tenant-owned domain events through the transactional outbox inside the business transaction. The privileged worker claims committed events with bounded MongoDB leases, dispatches through the configured transport, retries failed publication with bounded exponential delay, dead-letters after the attempt limit and records worker lifecycle audit events. Delivery is at least once; consumers must be idempotent and deduplicate by event ID.

This increment adds a continuously running worker daemon around the existing outbox runtime:

- Repeatedly dispatches bounded batches and backs off while the queue is empty.
- Requests a fresh signed system-worker credential for every batch, supporting short-lived credentials rotated by a mounted secret manager.
- Requires an absolute credential-file path, opens it without following symbolic links, checks that it is a regular file with no group/other permissions and enforces a strict 8 KiB bound. Credential contents are never logged.
- Uses bounded batch size, idle/active polling delays, retry count and exponential backoff.
- Stops cleanly on SIGTERM/SIGINT and closes the Nest application context and dedicated database clients.
- Emits small structured lifecycle records without tenant payloads, credential material or provider exception contents.

Run the daemon from services/api with:

```sh
npm run start:worker:daemon
```

Required environment:
- SYSTEM_WORKER_CREDENTIAL_FILE: absolute path to a secret-manager-mounted credential file. The file must be regular, at most 8 KiB and mode 0600/0400-equivalent (no group/other access). The file can be atomically rotated between batches.
- SYSTEM_WORKER_MONGODB_URI and optional SYSTEM_WORKER_MONGODB_DATABASE: dedicated least-privilege worker database identity.
- AGENT_WORKER_MONGODB_URI: distinct agent-worker database identity for the agent-aware transport.
- SYSTEM_WORKER_ISSUER, SYSTEM_WORKER_AUDIENCE, SYSTEM_WORKER_JWKS_URI: configured HTTPS JWKS verification settings.

Optional bounded controls:
- SYSTEM_WORKER_BATCH_SIZE (1–100, default 10).
- SYSTEM_WORKER_IDLE_DELAY_MS (250–60000, default 5000).
- SYSTEM_WORKER_ACTIVE_DELAY_MS (0–60000, default 250).
- SYSTEM_WORKER_MAX_CONSECUTIVE_FAILURES (1–100, default 12).
- SYSTEM_WORKER_MAX_BACKOFF_MS (1000–300000, default 60000).

## Security and delivery guarantees

- API and worker database URIs remain separate. The worker does not fall back to the API MongoDB URI.
- Worker credentials are short-lived and re-verified for every batch. The secret file is read again each cycle to support rotation.
- Worker identity must hold outbox.dispatch, audit.write and agent.execute; permission checks occur before event claims.
- The system-worker MongoDB role is restricted to outbox claim/update, worker/revocation registry reads and append-only platform audit inserts. It cannot read tenant domain collections.
- Each event is claimed with a unique lease owner. A worker crash leaves the lease to expire for recovery.
- Publication acknowledgement failure is not misclassified as a transport failure. The lease expires and the event may be delivered again.
- Provider error strings and payloads are not written to stdout/stderr or the outbox failure marker.
- The transport must be configured; the API default unconfigured transport fails closed.

## Tenant-context boundary and remaining work

The existing TenantJobEnvelope verification primitive validates bounded immutable envelopes and only establishes TenantContextService after cryptographic verification. However, the current outbox daemon does not yet execute arbitrary tenant jobs through a production queue adapter that invokes runVerifiedTenantJob. Agent work has its own dedicated worker identity/database boundary. OPS-001 therefore remains In progress until a production tenant-job producer/consumer adapter, replay/idempotency policy, queue-level cancellation/dead-letter operations, actual replica-set acceptance, operational metrics/alerts and authenticated deployment verification are delivered.

## Focused automated coverage

services/api/test/durable-worker-daemon.test.cjs covers per-batch credential refresh, graceful cancellation, invalid credential rejection, bounded configuration and terminal failure after the configured retry threshold. Existing outbox repository/dispatcher/worker and system-worker authorization tests cover durable claims, lease recovery, retry/dead-letter transitions, audit and least-privilege access.

**Status: continuous outbox worker orchestration increment implemented; OPS-001 not complete or production-verified.**
