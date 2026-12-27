# OPS-001 — Background worker and job orchestration

## Implemented foundation

This increment provides a pure job-envelope and retry policy. Tenant identity is supplied by trusted server context, never by the submitted job payload. The policy validates stable job and idempotency identifiers, a constrained job-type namespace, plain JSON-compatible payloads, prototype-key rejection, nesting, array-item, aggregate-node and serialized-size bounds, and capped exponential retry settings.

The normalized payload is detached from caller-owned objects and deeply frozen. Proxy-backed records and arrays are rejected before property reflection to avoid executing caller-controlled proxy traps at the worker boundary. Traversal is bounded to 100 array items per array and 500 aggregate payload nodes, limiting CPU and memory amplification even when serialized bytes remain small. Retry policies are revalidated at the public delay-calculation boundary. This policy does not itself enqueue, persist, execute, retry or acknowledge jobs.

## Security and integration boundaries

A production worker must re-establish and validate tenant context for every execution, use an allow-listed handler registry, enforce per-job authorization/service identity, and prevent cross-tenant reads/writes. Job persistence must use MongoDB Native durable state, unique tenant/idempotency indexes, leases/heartbeats, transactional outbox/inbox integration and atomic state transitions. Payload schemas must be specific to each registered job type.

## Acceptance still outstanding

1. Add tenant-scoped MongoDB job persistence, strict validators and tenant/idempotency indexes.
2. Implement enqueue/claim/lease/heartbeat/acknowledge/retry/dead-letter lifecycle with optimistic concurrency.
3. Add a worker runtime that rehydrates trusted tenant context and a registry of explicitly authorized handlers.
4. Integrate transactional outbox scheduling, cancellation and idempotent downstream effects.
5. Add replica-set concurrency, crash/restart, lease expiry, retry exhaustion and cross-tenant negative tests.
6. Add operational metrics, tracing, MAC/MAD visibility and administrative controls.

OPS-001 remains **In progress**, not complete.
