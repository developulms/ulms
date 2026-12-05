# System-worker MongoDB least-privilege role

## Intended privilege boundary

The system-worker runtime needs only these collection-level actions:

| Collection | Actions | Reason |
|---|---|---|
| `outbox_events` | `find`, `update` | Claim events and record published/retry/dead-letter transitions |
| `platform_system_workers` | `find` | Resolve enabled worker assignments and server-controlled permissions |
| `platform_system_worker_revocations` | `find` | Reject revoked credential identifiers |
| `platform_audit_events` | `insert` | Append privileged-operation audit records |

The role intentionally grants no `insert` or `remove` on outbox events, no mutation of worker assignments or revocations, no update/delete on audit events, no collection/database administration, and no access to tenant-owned academic collections.

## Artifact

`infra/mongodb/system-worker-role.js` defines the database-scoped `ulmsSystemWorker` role. It replaces the complete privilege set if the role already exists, so rerunning it removes stale extra grants from that role. It does not create a database user or assign the role to any user.

Example invocation after the separate runtime exists:

```sh
mongosh "$ULMS_WORKER_MONGODB_ADMIN_URI" \
  --eval 'var ULMS_WORKER_DB_NAME = "ulms"' \
  --file infra/mongodb/system-worker-role.js
```

Use an administrative deployment identity only for this provisioning operation. Store all connection strings in the deployment secret manager; never commit them.

## Critical activation constraint

**Do not apply this role to the current API MongoDB connection.** The verifier, audit writer and outbox repository are wired to `SystemWorkerMongoService`, which opens a separate MongoClient using only `SYSTEM_WORKER_MONGODB_URI`. It never falls back to the API `MONGODB_URI`. The ordinary API `MongoService` remains separate. Merged PR #60 adds a standalone one-shot worker process with a narrow Nest application context and a separate worker MongoClient. It excludes the HTTP AppModule, API MongoModule, controllers and tenant request guards. The code is not a deployed service: production worker URI, user and external scheduler/secret manager remain unconfigured.

Before provisioning a worker user:
1. Deploy the standalone one-shot worker process from PR #60 with a separate MongoClient configured with a worker-only URI.
2. Route only the verifier, outbox repository and audit writer in that runtime through the dedicated client.
3. Prove the API connection remains independent and cannot be reached using worker credentials.
4. PR #61 runs positive and negative authorization tests against an authenticated MongoDB instance in CI: outbox find/update, registry/revocation find and audit insert are allowed; audit mutation, outbox insert, registry/revocation mutation and tenant collection reads are denied. Repeat the same checks against the production deployment before activation.
5. Verify connection rotation, secret delivery, startup failure behavior, monitoring and emergency revocation.
6. Only then provision the user with this role and enable dispatch after the remaining issuer, registry, transport and operational gates are satisfied.

## Dedicated client configuration

The application-side worker client is implemented by `SystemWorkerMongoService` and is deliberately independent of the API `MongoService`.

| Variable | Required | Purpose |
|---|---|---|
| `SYSTEM_WORKER_MONGODB_URI` | Yes, to connect | Dedicated worker-only MongoDB connection string; never reuse the API URI |
| `SYSTEM_WORKER_MONGODB_DATABASE` | No | Worker database name; defaults to `ulms` |
| `SYSTEM_WORKER_MONGODB_MAX_POOL_SIZE` | No | Bounded pool size from 1 to 50; defaults to 5 |

If `SYSTEM_WORKER_MONGODB_URI` is absent, the worker database service remains disconnected and credential verification fails closed. If it is present but cannot connect or ping, application initialization fails rather than silently using API credentials. Store the URI in the deployment secret manager; never commit it or place it in logs.

PR #58 merged the dedicated client wiring for worker credential verification, outbox repository operations and append-only audit writes. PR #60 merged the separate one-shot runtime and HMAC-authenticated HTTPS webhook transport. PR #61 merged authenticated MongoDB allow/deny integration coverage; 184 API tests and all four required workflows passed on its exact head. The process is not deployed and no production credentials, endpoint, or role assignment are configured. Do not apply the role or enable production dispatch until the credential issuer, production database user, external scheduler/secret manager, receiver-side idempotency and production authorization tests are complete.

This is a deployment artifact and documented permission contract, not evidence that a production MongoDB role/user or worker runtime has been provisioned or tested.
