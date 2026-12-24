# MAC Persistent Worker Execution Contract

## Status

Design contract for the next MAC implementation increment. This document does not claim that a worker, provider adapter, credential broker, or deployment environment is operational.

## Security boundary

The existing MAC operation repository is tenant-scoped and relies on the request tenant context. A persistent worker must not bypass that boundary by querying the collection directly or by inventing a tenant identity. Queue discovery across tenants belongs to a separate, explicitly privileged system-worker repository with a dedicated least-privilege MongoDB identity. After discovery, the worker must enter a verified tenant context for every tenant-owned read/write. The tenant ID must come from the persisted operation and be revalidated at every boundary.

The API's ordinary MongoDB URI, browser configuration, and Vite `VITE_*` variables are not worker credentials. Worker credentials and provider credentials must be injected from a secret manager and referenced by opaque identifiers only. Never persist secret values in operation payloads, audit events, logs, or build artifacts.

## Required execution lifecycle

1. Discover a bounded page of eligible `queued` operations through the privileged queue repository. Use a stable sort and cursor; never load the entire queue.
2. Claim each operation with an atomic compare-and-swap on state, version, and lease fencing token. The first claim starts at fencing token 1; each expired-lease reclaim increments it exactly once.
3. Re-read the operation under its tenant context and validate tenant, operation identity, state, version, payload schema, approval record, and lease owner/token/expiry before any side effect.
4. Resolve a provider adapter from the versioned capability catalogue. Reject unsupported resource types, unverified capabilities, disallowed regions, and adapters outside the approved policy.
5. Resolve secret references just-in-time from the credential broker. Enforce provider/account/tenant/environment scope and least privilege. Never return secret material to the API or persist it.
6. Execute bounded steps with explicit timeouts, cancellation checks, idempotency keys, and a durable step journal. Each external side effect must have a deterministic operation/step key.
7. Renew the lease before expiry using compare-and-swap. A worker that loses its lease or observes a higher fencing token must stop issuing side effects immediately.
8. Persist progress and audit events with tenant binding, actor/worker identity, operation version, fencing token, provider reference, timestamps, and redacted result metadata.
9. Verify deployed resources independently using provider read APIs and application health/smoke tests. Only then transition to `succeeded`.
10. On retryable failure, apply bounded exponential backoff and a maximum attempt count. Route exhausted or non-retryable work to a dead-letter state requiring operator review.
11. Cancellation must prevent new side effects and wait for or safely interrupt the active step. Rollback is a separate approved operation with its own journal; never imply rollback succeeded because a delete request was accepted.
12. On process crash, lease expiry permits a new worker to reclaim the operation. The new worker must inspect the journal and provider state before resuming; it must not blindly repeat a non-idempotent side effect.

## Required data model

- Operation: tenant ID, operation ID, idempotency key, immutable intent/payload digest, lifecycle state, optimistic version, approval reference, attempt count, next-attempt time, lease owner/token/expiry, timestamps.
- Step journal: tenant ID, operation ID, step ID, deterministic idempotency key, adapter/version, resource reference, status, attempt, start/end timestamps, redacted output digest, error classification.
- Audit: append-only tenant-bound event with actor, worker, state/version transition, fencing token, approval reference, provider/account reference, and redaction status.
- Credential reference: opaque broker key plus provider/account/tenant/environment scope; never the secret itself.

All indexes must support tenant isolation, bounded queue scans, due retries, lease expiry, and unique operation/step idempotency. Migration rollout must be additive and tested against a replica set.

## Failure and retry rules

- Retry only classified transient failures; use capped exponential backoff with jitter.
- Do not retry authorization, policy, schema, approval, or capability-certification failures automatically.
- Treat ambiguous provider timeouts as unknown outcome: read provider state before retrying.
- A stale fencing token, lost lease, tenant mismatch, or approval mismatch is a hard stop.
- Dead-letter and rollback require explicit, auditable operator action.
- Logs and telemetry must redact credentials, tokens, personal data, and provider response fields not needed for diagnosis.

## Test and release gates

Before staging use, require tests for tenant queue isolation, duplicate claims, concurrent claim races, lease renewal and expiry, fencing-token rejection, worker crash/restart, retry scheduling, dead-lettering, cancellation, idempotent provider side effects, ambiguous timeouts, credential scope rejection, redaction, approval enforcement, and rollback recovery.

Provider adapters must first pass contract tests against a sandbox account. Production credentials require a separate approval and secret-manager binding. Deployment release gates: migration dry-run, backup/restore proof, staging smoke tests, security review, observability alerts, rollback rehearsal, and explicit production approval.

## Current implementation boundary

The current MAC PRs provide tenant-scoped operation persistence, lifecycle policy, optimistic concurrency, lease claim/fencing primitives, exact idempotency replay, and MongoDB replica-set integration coverage. They do not yet implement this persistent worker, cross-tenant queue repository, step journal, credential broker, provider adapters, automatic retry/dead-letter processing, or production deployment.
