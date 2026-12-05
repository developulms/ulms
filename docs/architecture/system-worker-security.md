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

The default `UnconfiguredSystemWorkerCredentialVerifier` rejects every credential. A production-capable `MongoSystemWorkerCredentialVerifier` is now available when `SYSTEM_WORKER_ISSUER`, `SYSTEM_WORKER_AUDIENCE` and `SYSTEM_WORKER_JWKS_URI` are configured. It verifies RS256 signatures, issuer/audience, bounded token lifetime, key IDs and bounded HTTPS JWKS retrieval; rejects revoked `jti` values; and resolves enabled worker identities and permissions from the server-controlled `platform_system_workers` collection. Token-supplied permissions are ignored. If configuration is absent, MongoDB is unavailable, verification fails or the worker is disabled, the verifier rejects the credential. `OutboxWorkerService` remains the only exported dispatch entry point; it requires `outbox.dispatch` and `audit.write` and records started/succeeded/failed outcomes. The raw dispatcher and repository remain private. No production issuer, worker registry provisioning, revocation writer or scheduled worker runtime is configured.

Do not activate outbox dispatch until all of the following exist and are verified:
1. Configure a production credential issuer and HTTPS JWKS endpoint; the verifier enforces RS256, issuer, audience, bounded lifetime and key refresh.
2. Provision server-controlled worker identities and least-privilege permissions in `platform_system_workers`; implement a controlled revocation writer for `platform_system_worker_revocations`. Migration `0007` establishes collection validation and indexes but does not provision identities.
3. An execution runtime with bounded concurrency, timeouts, cancellation and graceful shutdown.
4. Mandatory audit writes for dispatch start, success, failure, replay and administrative intervention.
5. Insert-only MongoDB audit credentials, retention/archival policy and monitoring/alerting.
6. Durable transport authentication, idempotent consumers, dead-letter inspection and audited replay.
7. Integration tests for expired/revoked credentials, permission denial, tenant-crossing operations, worker restart and audit durability.

## Current status

**Signed credential verification implementation merged in PR #56; all five required checks passed on its exact head. Production activation remains blocked by design until explicitly configured and provisioned.** The verifier has focused cryptographic, revocation, assignment, permission-source and fail-closed tests. Migration `0007` creates strict validators and indexes for the worker registry, credential revocations and platform audit events. No production issuer/JWKS, worker registry provisioning, revocation writer, scheduled runtime, MongoDB insert-only audit role, retention policy or operational alerting is configured.
