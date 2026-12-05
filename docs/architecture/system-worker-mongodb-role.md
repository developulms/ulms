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

**Do not apply this role to the current API MongoDB connection.** The verifier, audit writer and outbox repository are wired to `SystemWorkerMongoService`, which opens a separate MongoClient using only `SYSTEM_WORKER_MONGODB_URI`. It never falls back to the API `MONGODB_URI`. The ordinary API `MongoService` remains separate. This is client/credential isolation within the current API host; a separately deployed worker process and scheduler are still outstanding. The URI is not configured by application defaults.

Before provisioning a worker user:
1. Introduce a dedicated worker process/runtime and a separate MongoClient configured with a worker-only URI.
2. Route only the verifier, outbox repository and audit writer in that runtime through the dedicated client.
3. Prove the API connection remains independent and cannot be reached using worker credentials.
4. Run positive tests for each listed action and negative tests for audit update/delete, worker/revocation mutation, tenant collection access, and database administration.
5. Verify connection rotation, secret delivery, startup failure behavior, monitoring and emergency revocation.
6. Only then provision the user with this role and enable dispatch after the remaining issuer, registry, transport and operational gates are satisfied.

This is a deployment artifact and documented permission contract, not evidence that a production MongoDB role or worker runtime has been provisioned or tested.
