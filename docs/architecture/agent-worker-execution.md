# ULMS autonomous agent worker execution

Status: the worker execution, model-selected read-only tool loop, provider-side cancellation, approval workflow, opt-in memory, lease-renewal/total-run-deadline/retry hardening and durable per-message execution checkpoints are merged. The worker currently exposes read-only academic course, academic calendar, course offering, organization, gradebook assessment, admissions intake, linked student self-enrolment, learning assignment, own submission and creator-owned submission review tools. Admissions intake listing is supported by migration `0046-admissions-intake-timeline-index.ts`. No production deployment or live provider acceptance is claimed.

## Event flow

1. The authenticated API stores a user message in `agent_messages` and increments the owning conversation's message count.
2. In the same API MongoDB transaction, the API writes `agent.message.received` to the transactional outbox. The event contains the tenant ID, conversation/message IDs and owner ID; it does not contain message text.
3. The standalone outbox worker verifies its short-lived signed system-worker credential, resolves permissions from the platform worker registry, claims the outbox event with a lease and appends worker audit records.
4. `AgentAwareOutboxTransport` routes the agent event to `AgentExecutionService`. Non-agent events continue through the HTTPS webhook transport; conversation-created events are acknowledged internally.
5. The agent worker establishes a tenant context from the trusted server-generated outbox record and uses a separate MongoDB identity with narrowly scoped collection-level access to `agent_conversations` and `agent_messages`, tenant membership/registry reads, academic course/calendar/course offering/organization/gradebook assessment/admissions intake, linked student self-enrolment and learning assignment reads, approval reads/one-time consumption inserts, and opt-in memory reads.
6. The worker claims the user message with a four-minute execution lease, loads only that owner's recent messages in that tenant, restores saved model-round/tool-result checkpoints and calls the disabled-by-default model gateway. Each completed tool result and final response is checkpointed under the current lease before continuing; retries resume from the last saved result rather than repeating completed read tools.
7. On success, one MongoDB transaction marks the user message completed, inserts the assistant response and increments the conversation message count. The worker then records the success audit.
8. Transient execution failures release the message lease and return the event to the outbox retry policy. Replayed events skip already completed or failed messages.

## Separate identities and permissions

The worker intentionally uses two database identities. Never reuse the API's `MONGODB_URI`.

| Credential | Required scope |
|---|---|
| `SYSTEM_WORKER_MONGODB_URI` | Existing `ulmsSystemWorker` role: outbox event claim/update, worker registry/revocation reads, append-only platform audit inserts. |
| `AGENT_WORKER_MONGODB_URI` | Dedicated `ulmsAgentWorker` role for tenant-scoped agent conversations/messages, read-only tenant membership and tenant registry resolution, read-only academic course, calendar, course offering, organization, gradebook assessment, admissions intake, linked student enrolment and learning assignment records and memory, read-only approval records, and insert-only approval-consumption receipts. No platform audit, system-worker credential or outbox lease writes. |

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

The outbox's lease and retry policy remains the outer delivery guarantee. A worker crash can repeat the current model request if it failed before its response was checkpointed; the stable message ID and round number form the provider idempotency key. Completed tool results and a saved final response are reused after recovery. Only one assistant response can be committed for a completed message.

## Enablement requirements

- Apply database migrations `0041` and `0047` before the agent worker handles events. Migration `0047` extends the strict `agent_messages` validator with bounded round, tool-call, tool-result and final-response checkpoints.
- Provision a separate `ulmsAgentWorker` database user and set `AGENT_WORKER_MONGODB_URI`.
- Provision the signed system-worker credential with the permissions listed above.
- Configure provider variables in the deployment secret manager; never expose the API key to the browser.
- Set `ULMS_AGENT_ENABLED=true` only after all credentials, role grants, provider limits and worker runtime are validated.
- Keep `ULMS_AGENT_ENABLED=false` by default. When disabled, the worker marks the accepted user message failed with a non-sensitive status rather than generating a fabricated response.

## Remaining product gates

This worker generates text responses and executes bounded, model-selected read-only academic course, calendar, course offering, organization, gradebook assessment, admissions intake and own-student enrolment and learning-assignment tools. It does not yet provide token streaming, durable multi-step run/checkpoint recovery, broad cross-domain tool coverage, multimodal attachments, model routing, cost accounting or MAC/MAD operational controls. These remain required before the Chat Agent can be described as fully autonomous or production complete.

## MongoDB Atlas provisioning

Both mongosh role scripts, `infra/mongodb/system-worker-role.js` and `infra/mongodb/agent-worker-role.js`, are for self-managed MongoDB only. Atlas custom database roles must be created through the Atlas UI, Atlas CLI or Atlas Administration API; Atlas rolls back role changes made through unsupported direct shell commands. See the [Atlas custom database roles guide](https://www.mongodb.com/docs/atlas/security-add-mongodb-roles/).

For an Atlas deployment, create these two custom roles through **Database & Network Access → Custom Roles**. Use no inherited roles and scope each privilege to the exact `ulms` collection:

| Custom role | Collection | Atlas actions |
|---|---|---|
| `ulmsAgentWorker` | `agent_conversations` | FIND, UPDATE |
| `ulmsAgentWorker` | `agent_messages` | FIND, INSERT, UPDATE |
| `ulmsAgentWorker` | `tenant_memberships`, `tenant_registry`, `academic_courses`, `academic_calendars`, `academic_course_offerings`, `academic_organizations`, `academic_grade_assessments`, `admissions_intakes`, `tenant_student_identity_links`, `tenant_resource_registry`, `learning_assignments`, `learning_submissions`, `agent_memory_preferences`, `agent_memories`, `agent_approvals` | FIND |
| `ulmsAgentWorker` | `agent_approval_consumptions` | INSERT |
| `ulmsSystemWorker` | `outbox_events` | FIND, UPDATE |
| `ulmsSystemWorker` | `platform_system_workers` | FIND |
| `ulmsSystemWorker` | `platform_system_worker_revocations` | FIND |
| `ulmsSystemWorker` | `platform_audit_events` | INSERT |

Then create separate database users and assign only their corresponding custom roles. Do not grant `Atlas Admin`, `readWriteAnyDatabase`, or any database-wide role to either worker. Atlas custom-role changes can take time to deploy on some cluster tiers; verify effective permissions before starting the worker.


## User-controlled memory and approvals

The merged memory feature is disabled by default. When a user explicitly enables it, the worker may read only that user's unexpired entries in the active tenant. Memory content is bounded and treated as untrusted reference data. Disabling consent transactionally removes the user's saved entries. Apply migration `0044` and grant the worker read-only access to `agent_memory_preferences` and `agent_memories` before enabling it.

The merged approval workflow stores tenant/conversation-scoped proposals, enforces requester/reviewer separation of duties and MFA for decisions, expires requests, and supports a one-time worker consumption receipt. No write-capable institutional tool is currently registered. The worker receives find-only access to `agent_approvals` and insert-only access to `agent_approval_consumptions`; the approval gate must be connected immediately before each future write adapter.

## Lease hardening

Merged lease hardening renews the four-minute message lease before model/tool work, verifies execution ID and lease owner after provider/tool calls, aborts provider requests on cancellation or lease loss, and requires an unexpired matching lease in the final transaction. A 210-second total run deadline remains below the five-minute outbox lease. Transient database/audit/infrastructure errors propagate to the outbox retry policy; only user input/authorization denials are sanitized for the model.


## Authenticated persisted-message stream

The authenticated conversation API exposes `GET /api/agent/conversations/:conversationId/events` as server-sent events. The stream verifies conversation ownership before subscribing and applies the authenticated tenant, conversation and owner filters to every poll. It emits only newly persisted message records, ordered by `createdAt` and `_id`, with a composite replay cursor (`createdAt|messageId`). Clients reconnect using the last cursor; each poll is bounded to 100 messages, overlapping polls are prevented, and heartbeat events keep idle connections alive. The web client uses authenticated fetch streaming (bearer token and active tenant headers), reconnects from the last event cursor, deduplicates messages and retains the existing bounded polling path for message-status refresh.

This is durable message-event streaming, not provider token-delta streaming. The provider adapters still return a completed response before the assistant message is persisted; partial token streaming remains a separate capability.
