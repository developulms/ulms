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

Protected worker operations call `assertPermission()` at the execution boundary. A valid worker identity is not a blanket platform superuser grant. The generic outbox worker requires both `outbox.dispatch` and `audit.write` before it records a start event or invokes the dispatcher. The `agent.execute` permission is checked only for `agent.message.received` events; ordinary webhook/tenant events and the no-op `agent.conversation.created` event do not require agent execution privilege.

## Audit contract

`SystemWorkerAuditService` appends immutable records to `platform_audit_events`. Each record identifies the system-worker actor, action, resource type and ID, outcome, correlation ID and timestamp. Audit writes require the explicit `audit.write` permission.

The service exposes no update or delete operation. The intended dedicated worker MongoDB role grants only `insert` on the audit collection. Retention, archival, tamper-evidence, alerting and platform administrator read access require separate controls and are not yet configured.

## Credential verifier

The default `UnconfiguredSystemWorkerCredentialVerifier` rejects every credential. A production-capable `MongoSystemWorkerCredentialVerifier` is available when `SYSTEM_WORKER_ISSUER`, `SYSTEM_WORKER_AUDIENCE` and `SYSTEM_WORKER_JWKS_URI` are configured. It verifies RS256 signatures, issuer/audience, bounded token lifetime, key IDs and bounded HTTPS JWKS retrieval; rejects revoked `jti` values; and resolves enabled worker identities and permissions from the server-controlled `platform_system_workers` collection. Token-supplied permissions are ignored. If configuration is absent, MongoDB is unavailable, verification fails or the worker is disabled, the verifier rejects the credential.

`OutboxWorkerService` remains the only exported dispatch entry point; it requires `outbox.dispatch` and `audit.write` and records started/succeeded/failed outcomes. The raw dispatcher and repository remain private. Migration `0007` establishes collection validation and indexes but does not provision identities.

## MongoDB least privilege

The proposed database-scoped role is defined in `infra/mongodb/system-worker-role.js` and documented in [system-worker MongoDB role](system-worker-mongodb-role.md). It grants:
- `outbox_events`: `find`, `update`
- `platform_system_workers`: `find`
- `platform_system_worker_revocations`: `find`
- `platform_audit_events`: `insert`

It grants no tenant collection access, worker registry/revocation mutation, audit update/delete, outbox insert/delete or database administration.

**Do not assign this role to the current API MongoDB connection.** Merged PR #58 wires the verifier, audit writer and outbox repository to `SystemWorkerMongoService`, which creates a distinct MongoClient using only `SYSTEM_WORKER_MONGODB_URI`; it never falls back to the API's `MONGODB_URI`. PR #60 adds a standalone Nest application-context worker entry point that excludes the HTTP `AppModule`, API `MongoModule`, tenant request guards and HTTP controllers. It performs one bounded, credential-verified batch and exits; an external scheduler/secret manager must supply a fresh short-lived credential for each invocation. The API `MongoService` remains separate. PR #61 adds authenticated MongoDB integration coverage for the exact worker permission matrix; production role provisioning remains a separate controlled deployment operation. The role script is not applied by CI or application startup.

## Standalone runtime and webhook transport

PR #60 adds `pnpm --filter @ulms/api start:worker`, a one-shot worker process with a deliberately narrow dependency graph. It requires `SYSTEM_WORKER_CREDENTIAL`, `SYSTEM_WORKER_MONGODB_URI`, `SYSTEM_WORKER_ISSUER`, `SYSTEM_WORKER_AUDIENCE`, `SYSTEM_WORKER_JWKS_URI`, `ULMS_OUTBOX_WEBHOOK_URL` and `ULMS_OUTBOX_WEBHOOK_SECRET`. The webhook URL must be canonical HTTPS; the secret must contain at least 32 UTF-8 bytes. Requests are HMAC-SHA256 signed over `timestamp + "." + exact request body`, include a stable event ID for consumer idempotency, reject redirects, and use a bounded timeout. Non-2xx responses fail the delivery so the outbox lease/retry policy can operate. Delivery is at-least-once; the receiving integration must deduplicate event IDs. No endpoint, secret, worker issuer, MongoDB user or production credential is provisioned by this code.

The receiver requirements, including raw-body signature verification, replay-window enforcement, constant-time MAC comparison, tenant validation and durable idempotency, are specified in [the outbox webhook contract](../integrations/outbox-webhook-contract.md). The sender releases response streams after evaluating HTTP status. The process handles one bounded batch and exits. It does not embed a scheduler, credential issuer, secret manager, webhook receiver or production deployment. A scheduler/orchestrator must securely inject a fresh credential (maximum 15-minute token lifetime enforced by the verifier) for each invocation and supervise retries/restarts. The worker process does not import the HTTP API application or its ordinary MongoDB module.

## Activation gate

Do not activate production outbox dispatch until all of the following exist and are verified:
1. Configure a production credential issuer and HTTPS JWKS endpoint; the verifier enforces RS256, issuer, audience, bounded lifetime and key refresh.
2. Provision server-controlled worker identities and least-privilege permissions in `platform_system_workers`; implement a controlled revocation writer for `platform_system_worker_revocations`. Migration `0007` establishes collection validation and indexes but does not provision identities.
3. Deploy the standalone one-shot runtime from merged PR #60 with a worker-only URI; verify the production role assignment with positive and negative database authorization tests. PR #61 passes this permission matrix against an isolated authenticated MongoDB CI instance; the production role/user is not provisioned by CI.
4. Provide bounded concurrency, timeouts, cancellation and graceful shutdown.
5. Enforce mandatory audit writes for dispatch start, success, failure, replay and administrative intervention.
6. Configure retention/archival policy, monitoring/alerting and durable transport authentication.
7. Implement idempotent consumers, dead-letter inspection and audited replay.
8. Test expired/revoked credentials, permission denial, tenant-crossing operations, worker restart and audit durability.

## Current status

**Signed credential verification implementation merged in PR #56; PR #58 merged the dedicated worker MongoClient boundary; PR #60 merged the standalone one-shot worker runtime and HMAC-authenticated HTTPS webhook transport; PR #61 merged authenticated MongoDB allow/deny integration tests (184 API tests passed and all four required workflows passed on its exact head). Production worker URI/user, role application, issuer/JWKS, registry provisioning, revocation writer, scheduler/secret-manager deployment, webhook endpoint/secret, receiver-side idempotency, production authorization verification, retention and operational alerting remain unconfigured. Production activation remains blocked by design until explicitly deployed and verified.
