# OPS-001 — Background worker and job orchestration

## Scope of this increment

This increment starts OPS-001 with a pure job-envelope and retry policy. It binds tenant identity from trusted server context (not caller payload), validates job identifiers/types, enforces JSON-safe bounded payloads, and validates capped exponential retry settings.

## Policy semantics

- A job's tenant is supplied by trusted server context and is never accepted from the submitted job payload.
- Job IDs and idempotency keys are bounded stable identifiers; job types use a controlled lowercase namespace.
- Payloads must be plain JSON-compatible objects, bounded by nesting depth and serialized size, with prototype-manipulation keys and non-finite numbers rejected.
- Envelope, retry-policy, nested object and array values are copied from own enumerable data descriptors. Accessors, symbols, hidden fields, sparse arrays, array extensions and hostile proxy reflection fail closed without invoking caller getters.
- The normalized payload is a deeply frozen snapshot. Mutating the caller's original object after normalization cannot change the accepted job data.
- Retry attempts, base delay, maximum delay and multiplier have explicit bounds. Retry delay is capped and uses one-based retry attempt numbering.
- This policy does not itself enqueue, persist, execute, retry or acknowledge jobs.

## Security and integration boundaries

A production worker must re-establish and validate tenant context for every execution, use an allow-listed handler registry, enforce per-job authorization/service identity, and prevent cross-tenant reads/writes. Job persistence must use MongoDB Native durable state, unique tenant/idempotency indexes, leases/heartbeats, transactional outbox/inbox integration and atomic state transitions. Payload schemas must be specific to each registered job type.

## Acceptance still outstanding

1. Add tenant-scoped MongoDB job persistence, strict validators and tenant/idempotency indexes.
2. Implement enqueue/claim/lease/heartbeat/acknowledge/retry/dead-letter lifecycle with optimistic concurrency.
3. Add a worker runtime that rehydrates trusted tenant context and a registry of explicitly authorized handlers.
4. Integrate transactional outbox scheduling, cancellation and idempotent downstream effects.
5. Add replica-set concurrency, crash/restart, lease expiry, retry exhaustion and cross-tenant negative tests.
6. Add operational metrics, tracing, MAC/MAD visibility and administrative controls.

OPS-001 remains In Progress, not complete.
