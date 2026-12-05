# ULMS privileged system-worker identity and audit boundary

## Purpose

System workers perform platform-level operations that cross tenant boundaries, including transactional outbox dispatch. They are not ordinary tenant users and must never inherit privileges from a tenant principal or a caller-supplied job payload.

## Verified identity contract

`SystemWorkerContextService.runVerified()` accepts an opaque credential and delegates authentication to `TrustedSystemWorkerCredentialVerifier`. The verifier contract requires a production adapter to authenticate a signed, short-lived credential, enforce issuer and audience, key rotation and revocation, and resolve worker permissions from server-controlled assignments.

The context service independently validates and snapshots the verifier result:
- Worker ID and correlation ID are bounded identifiers.
- Audience must be exactly `ulms-system-worker`.
- Issued and expiry times must be safe integers, valid under bounded clock skew, and no more than 15 minutes apart.
- Permissions must be unique, bounded identifiers in a dense native array with own enumerable data indices.
- Accessor-backed fields, custom-prototype/sparse/decorated arrays, unknown properties and malformed identities fail closed.
- The resulting identity and permission list are copied and frozen in `AsyncLocalStorage`; no resolver-owned mutable object is retained.

Protected worker operations call `assertPermission()` at the execution boundary. A valid worker identity is not a blanket platform superuser grant. The outbox worker requires both `outbox.dispatch` and `audit.write` before it records a start event or invokes the dispatcher.

## Audit contract

`SystemWorkerAuditService` appends immutable records to `platform_audit_events`. Each record identifies the system-worker actor, action, resource type and ID, outcome, correlation ID and timestamp. Audit writes require the explicit `audit.write` permission.

The service exposes no update or delete operation. Production MongoDB credentials for a worker runtime must be restricted to insert-only access on the audit collection. Retention, archival, tamper-evidence, alerting and platform administrator read access require separate controls and are not yet configured.

## Activation gate

The default `UnconfiguredSystemWorkerCredentialVerifier` rejects every credential. `SystemWorkerModule` is now imported by `OutboxModule`. `OutboxWorkerService` is the only exported dispatch entry point; it requires a verified short-lived worker credential, explicit `outbox.dispatch` and `audit.write` permissions, and records started/succeeded/failed outcomes. The raw `OutboxDispatcher` and repository remain private. The default verifier still rejects every credential, and no scheduled worker runtime is registered.

Do not activate outbox dispatch until all of the following exist and are verified:
1. A production credential issuer and verifier with key rotation, revocation and audience enforcement.
2. Server-controlled worker identities and least-privilege permission assignments.
3. An execution runtime with bounded concurrency, timeouts, cancellation and graceful shutdown.
4. Mandatory audit writes for dispatch start, success, failure, replay and administrative intervention.
5. Insert-only MongoDB audit credentials, retention/archival policy and monitoring/alerting.
6. Durable transport authentication, idempotent consumers, dead-letter inspection and audited replay.
7. Integration tests for expired/revoked credentials, permission denial, tenant-crossing operations, worker restart and audit durability.

## Current status

**Credential-gated dispatch boundary implemented; production activation blocked by design.** Identity snapshot validation, permission checks, a fail-closed verifier, append-only audit-writing API and the audited outbox worker entry point have focused tests. The outbox worker cannot dispatch until a production verifier accepts a credential with both required permissions. No production verifier, worker credential issuer, scheduled worker runtime, MongoDB audit role, retention policy or operational alerting is configured.
