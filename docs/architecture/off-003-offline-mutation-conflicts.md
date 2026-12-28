# OFF-003 — Offline mutation envelope and conflict policy

## Data boundary

The current policy accepts only three aggregate types: public course content, user preferences and draft workspaces. Classification is derived server-side from aggregate type: public course content is public; preferences and drafts are internal. No client-supplied classification is accepted. Official grades, attendance, transcripts, finance, identity, personnel and other unapproved categories are rejected.

The policy stores only envelope metadata and a SHA-256 digest, not the payload itself. The sync service must canonicalize payload bytes, recompute digest/size and validate the aggregate-specific schema before persistence or application.

## Trust and policy

Tenant ID, registered device ID and enabled device policy are passed separately from the client mutation. Policy bounds payload size to at most 5 MiB and requires an explicit expiry no later than the device policy expiry. Operation IDs, aggregate IDs, base versions, schema versions, local sequence and idempotency keys are validated.

## Conflict semantics

A sync result is bound to the exact tenant, device and operation ID. Accepted outcomes require a newer server version. Conflicts are preserved with the latest server version and reason; no last-write-wins or automatic overwrite is performed. Rejection requires a reason. Terminal outcomes cannot be replayed against the same envelope.

## Not implemented by this policy

No IndexedDB queue, Service Worker, encryption, device keys, network retry, server sync endpoint, MongoDB persistence, inbox/outbox, durable unique indexes, transactional audit, conflict UI or device SDK is provided. These are required before calling OFF-003 operational or accepted.

## Acceptance

Test offline persistence and recovery in real browsers/devices; prove tenant/device isolation, key revocation, schema migrations, quota exhaustion behavior, duplicate replay idempotency, server-version conflict resolution, atomic domain/audit/outbox writes and replica-set failover.
\n\n### Field-path safety hardening\n\nChanged-field paths are treated as structured dotted paths. Empty path segments and prototype-sensitive segments (`constructor`, `prototype`, and `__proto__`) are rejected before overlap analysis, preventing unsafe field names from reaching downstream merge handlers. This policy remains advisory: callers must still authorize, revalidate and persist mutations transactionally.\n