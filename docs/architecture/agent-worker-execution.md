# ULMS autonomous agent worker execution

Status: worker execution in [PR #544](https://github.com/developulms/ulms/pull/544) and the read-only academic adapter in [PR #548](https://github.com/developulms/ulms/pull/548) are merged. Bounded model-invoked tool calling is under implementation in branch `feat/agent-autonomous-tool-calling-phase-230`; it is not considered operational until its CI checks, migrations, shared HMAC secret and authenticated end-to-end deployment acceptance pass.

## Event flow

1. The authenticated API stores a user message in `agent_messages` and increments the owning conversation's message count.
2. In the same API MongoDB transaction, the API writes `agent.message.received` to the transactional outbox. The event contains the tenant ID, conversation/message IDs and owner ID; it does not contain message text.
3. The standalone outbox worker verifies its short-lived signed system-worker credential, resolves permissions from the platform worker registry, claims the outbox event with a lease and appends worker audit records.
4. `AgentAwareOutboxTransport` routes the agent event to `AgentExecutionService`. Non-agent events continue through the HTTPS webhook transport; conversation-created events are acknowledged internally.
5. The agent worker establishes a tenant context from the trusted server-generated outbox record and uses a separate MongoDB identity with collection-level access only to `agent_conversations` and `agent_messages`.
6. The worker claims the user message with a four-minute execution lease and loads only that owner's recent messages in that tenant.
7. When the internal tool transport is configured, the worker fetches the server allow-list and supplies it to the model provider. The model may request only advertised functions. The worker bounds orchestration to four rounds/eight calls and invokes the API through a signed HTTPS request bound to the current message execution lease.
8. The API verifies the HMAC, timestamp and one-time nonce; verifies the active message/conversation lease; resolves current active tenant membership; and delegates to the existing academic domain service, which rechecks `academic.course.read`. The API records the tool audit event through the transactional outbox.
9. On success, one MongoDB transaction marks the user message completed, inserts the final assistant response and increments the conversation message count. Intermediate tool calls are not persisted as final messages; worker recovery/checkpoints remain a follow-on feature.
10. Transient execution failures release the message lease and return the event to the outbox retry policy. Replayed events skip already completed or failed messages.

## Separate identities and permissions

The worker intentionally uses two database identities. Never reuse the API's `MONGODB_URI`.

| Credential | Required scope |
|---|---|
| `SYSTEM_WORKER_MONGODB_URI` | Existing `ulmsSystemWorker` role: outbox event claim/update, worker registry/revocation reads, append-only platform audit inserts. |
| `AGENT_WORKER_MONGODB_URI` | New `ulmsAgentWorker` role: read/update conversations; read/insert/update messages. No platform audit, worker credential, revocation, or outbox lease access. |
| `ULMS_AGENT_INTERNAL_TOOL_SECRET` | Shared high-entropy HMAC secret held only by API and agent worker; signs internal tool discovery/execution calls. Never expose it to the browser. |
| `ULMS_AGENT_INTERNAL_API_BASE_URL` | HTTPS API base URL including the `/api` prefix; used only by the agent worker. |

Apply `infra/mongodb/agent-worker-role.js` with an authorized MongoDB administrator, then assign `ulmsAgentWorker` only to a dedicated agent-worker database user. The role script replaces the role's full privilege set so stale grants are not retained.

The signed system-worker assignment must include all three permissions:

- `outbox.dispatch`
- `audit.write`
- `agent.execute`

The worker credential must be short-lived and validated against the configured issuer, audience, JWKS and revocation registry. The worker never trusts permissions from the message or browser.

## Message state and recovery

- `received`: durable user message accepted by the API.
- `processing`: claimed by one worker execution with `executionId`, `leaseOwner` and `leaseUntil`.
- `completed`: assistant response committed; replay is idempotent.
- `failed`: terminal failure such as unavailable conversation or provider intentionally disabled.

The outbox's lease and retry policy remains the outer delivery guarantee. A worker crash can cause a provider request to be repeated after lease expiry; the stable message ID is sent as an idempotency key to providers that support it. Only one assistant response can be committed for a completed message.

## Enablement requirements

- Apply database migration `0041` for execution leases and migration `0042` for expiring, unique tool-request nonces before enabling autonomous tool execution.
- Provision a separate `ulmsAgentWorker` database user and set `AGENT_WORKER_MONGODB_URI`.
- Provision the signed system-worker credential with the permissions listed above.
- Configure provider variables, `ULMS_AGENT_INTERNAL_API_BASE_URL` and `ULMS_AGENT_INTERNAL_TOOL_SECRET` in the deployment secret manager; never expose any of these secrets to the browser.
- Set `ULMS_AGENT_ENABLED=true` only after all credentials, role grants, provider limits and worker runtime are validated.
- Keep `ULMS_AGENT_ENABLED=false` by default. When disabled, the worker marks the accepted user message failed with a non-sensitive status rather than generating a fabricated response.

## Remaining product gates

The worker now has a bounded model-selected tool-call loop in the follow-on branch, but only one read-only academic adapter is registered. The current loop has no durable run checkpoints or resumable per-step state. It does not yet provide token streaming, human approvals, write-capable tools, scoped long-term memory/retrieval, multimodal attachments, model routing, cost accounting or MAC/MAD operational controls. These remain required before the Chat Agent can be described as fully autonomous or production complete.

## MongoDB Atlas provisioning

Both mongosh role scripts, `infra/mongodb/system-worker-role.js` and `infra/mongodb/agent-worker-role.js`, are for self-managed MongoDB only. Atlas custom database roles must be created through the Atlas UI, Atlas CLI or Atlas Administration API; Atlas rolls back role changes made through unsupported direct shell commands. See the [Atlas custom database roles guide](https://www.mongodb.com/docs/atlas/security-add-mongodb-roles/).

For an Atlas deployment, create these two custom roles through **Database & Network Access → Custom Roles**. Use no inherited roles and scope each privilege to the exact `ulms` collection:

| Custom role | Collection | Atlas actions |
|---|---|---|
| `ulmsAgentWorker` | `agent_conversations` | FIND, UPDATE |
| `ulmsAgentWorker` | `agent_messages` | FIND, INSERT, UPDATE |
| `ulmsSystemWorker` | `outbox_events` | FIND, UPDATE |
| `ulmsSystemWorker` | `platform_system_workers` | FIND |
| `ulmsSystemWorker` | `platform_system_worker_revocations` | FIND |
| `ulmsSystemWorker` | `platform_audit_events` | INSERT |

Then create separate database users and assign only their corresponding custom roles. Do not grant `Atlas Admin`, `readWriteAnyDatabase`, or any database-wide role to either worker. Atlas custom-role changes can take time to deploy on some cluster tiers; verify effective permissions before starting the worker.
