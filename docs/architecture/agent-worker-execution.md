# ULMS autonomous agent worker execution

Status: the worker execution, model-selected read-only tool loop, provider-side cancellation, approval workflow, opt-in memory, lease-renewal/total-run-deadline/retry hardening, durable per-message execution checkpoints and provider token streaming are merged. The worker currently exposes read-only academic course, academic calendar, academic curriculum, course offering, organization, gradebook assessment, admissions intake, linked student self-enrolment, learning assignment, own submission and creator-owned submission review tools. Partial responses are checkpointed under the active lease and exposed only to the authenticated owner while processing. Provider-reported input, output and total token counts are stored once per model round in the append-only `agent_usage_records` collection; monetary cost is not fabricated without a governed rate card. The authenticated `GET /api/agent/usage/mine` endpoint exposes only the current subject's tenant-scoped recent token totals and model-round summaries to the Chat Agent workspace; it never returns prompts, completions or another user's records. Admissions intake listing is supported by migration `0046-admissions-intake-timeline-index.ts`; learning assignments require `0036-learning-assignments.ts`, streaming partial snapshots require migration `0048-agent-streaming-partial-response.ts`, and provider-reported token usage records require migration `0049-agent-usage-metering.ts`. No production deployment or live provider acceptance is claimed.

## Provider circuit breaker

The model gateway tracks consecutive provider failures in process memory. Three consecutive provider `ServiceUnavailable` failures open the circuit by default; after 30 seconds, one half-open probe is allowed. A successful probe closes the circuit and resets the failure counter. Caller cancellation and downstream partial-checkpoint persistence failures do not count as provider failures.

| Environment variable | Default | Bounds |
|---|---:|---:|
| `ULMS_AGENT_CIRCUIT_FAILURE_THRESHOLD` | `3` | integer 1–10 |
| `ULMS_AGENT_CIRCUIT_RESET_TIMEOUT_MS` | `30000` | integer 1000–300000 |

The authenticated `GET /api/agent/status` endpoint returns only whether the provider is configured and the local circuit state/failure count/retry delay. It never returns credentials. This breaker is process-local; it is not a distributed circuit state or provider failover mechanism. Multi-provider routing and shared health state remain future work.

## Event flow

1. The authenticated API stores a user message in `agent_messages` and increments the owning conversation's message count.
2. In the same API MongoDB transaction, the API writes `agent.message.received` to the transactional outbox. The event contains the tenant ID, conversation/message IDs and owner ID; it does not contain message text.
3. The standalone outbox worker verifies its short-lived signed system-worker credential, resolves permissions from the platform worker registry, claims the outbox event with a lease and appends worker audit records.
4. `AgentAwareOutboxTransport` routes the agent event to `AgentExecutionService`. Non-agent events continue through the HTTPS webhook transport; conversation-created events are acknowledged internally.
5. The agent worker establishes a tenant context from the trusted server-generated outbox record and uses a separate MongoDB identity with narrowly scoped collection-level access to `agent_conversations` and `agent_messages`, tenant membership/registry reads, academic course/calendar/curriculum/course offering/organization/gradebook assessment/admissions intake, linked student self-enrolment, learning assignment and submission reads, approval reads/one-time consumption inserts, and opt-in memory reads.
6. The worker claims the user message with a four-minute execution lease, loads only that owner's recent messages in that tenant, restores saved model-round/tool-result checkpoints and calls the disabled-by-default model gateway. Provider text deltas are streamed to the authenticated workspace and partial-response snapshots are persisted under the current lease, throttled to at least 512 new characters or 750 milliseconds. Each completed tool result and final response is checkpointed before continuing; retries clear incomplete partial output and resume from the last saved completed result rather than repeating completed read tools.
7. On success, one MongoDB transaction marks the user message completed, inserts the assistant response and increments the conversation message count. The worker then records the success audit.
8. Transient execution failures release the message lease and return the event to the outbox retry policy. Replayed events skip already completed or failed messages.

## Separate identities and permissions

The worker intentionally uses two database identities. Never reuse the API's `MONGODB_URI`.

| Credential | Required scope |
|---|---|
| `SYSTEM_WORKER_MONGODB_URI` | Existing `ulmsSystemWorker` role: outbox event claim/update, worker registry/revocation reads, append-only platform audit inserts. |
| `AGENT_WORKER_MONGODB_URI` | Dedicated `ulmsAgentWorker` role for tenant-scoped agent conversations/messages, read-only tenant membership and tenant registry resolution, read-only academic course, calendar, curriculum, course offering, organization, gradebook assessment, admissions intake, linked student enrolment and learning assignment records and memory, read-only approval records, insert-only approval-consumption receipts, and insert-only provider usage records. No platform audit, system-worker credential or outbox lease writes. |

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

The outbox's lease and retry policy remains the outer delivery guarantee. A worker crash can repeat the current model request if it failed before its response was checkpointed; the stable message ID and round number form the provider idempotency key. The latest partial response is visible only while the message is processing and can be recovered when reopening that conversation. Completed tool results and a saved final response are reused after recovery. Only one assistant response can be committed for a completed message.

## Enablement requirements

- Apply database migrations `0036`, `0041`, `0047`, `0048` and `0049` before the agent worker handles events. Migration `0036` provisions learning assignments; migration `0047` extends the strict `agent_messages` validator with bounded round, tool-call, tool-result and final-response checkpoints; migration `0048` adds a bounded partial-response snapshot for authenticated token streaming; migration `0049` creates strict tenant-scoped provider usage records and unique per-message/per-round and owner timeline indexes.
- Provision a separate `ulmsAgentWorker` database user and set `AGENT_WORKER_MONGODB_URI`.
- Provision the signed system-worker credential with the permissions listed above.
- Configure provider variables in the deployment secret manager; never expose the API key to the browser.
- Set `ULMS_AGENT_ENABLED=true` only after all credentials, role grants, provider limits and worker runtime are validated.
- Keep `ULMS_AGENT_ENABLED=false` by default. When disabled, the worker marks the accepted user message failed with a non-sensitive status rather than generating a fabricated response.

## Remaining product gates

This worker streams provider text deltas into lease-fenced partial-response checkpoints and displays the latest snapshot in the authenticated workspace. It executes bounded, model-selected read-only academic, admissions, student-enrolment, learning-assignment and submission-review tools. The current workspace retains bounded polling for active status and partial-response snapshots, and additionally consumes an authenticated persisted-message event stream with stable `(createdAt, messageId)` replay cursors. The model gateway uses a process-local provider circuit breaker (default: three consecutive provider failures, 30-second cooldown, one half-open recovery probe) and exposes non-secret availability state through authenticated `GET /api/agent/status`. This event stream replays committed messages, not provider token deltas; token deltas continue through lease-fenced partial snapshots. Durable multi-message plan orchestration, broader cross-domain tools, multimodal attachments, model routing, monetary cost calculation/rate-card controls and MAC/MAD operational controls remain; the Chat Agent is not fully autonomous or production complete until these gates and live acceptance are complete.

## MongoDB Atlas provisioning

Both mongosh role scripts, `infra/mongodb/system-worker-role.js` and `infra/mongodb/agent-worker-role.js`, are for self-managed MongoDB only. Atlas custom database roles must be created through the Atlas UI, Atlas CLI or Atlas Administration API; Atlas rolls back role changes made through unsupported direct shell commands. See the [Atlas custom database roles guide](https://www.mongodb.com/docs/atlas/security-add-mongodb-roles/).

For an Atlas deployment, create these two custom roles through **Database & Network Access → Custom Roles**. Use no inherited roles and scope each privilege to the exact `ulms` collection:

| Custom role | Collection | Atlas actions |
|---|---|---|
| `ulmsAgentWorker` | `agent_conversations` | FIND, UPDATE |
| `ulmsAgentWorker` | `agent_messages` | FIND, INSERT, UPDATE |
| `ulmsAgentWorker` | `tenant_memberships`, `tenant_registry`, `academic_courses`, `academic_curricula`, `academic_calendars`, `academic_course_offerings`, `academic_organizations`, `academic_grade_assessments`, `admissions_intakes`, `tenant_student_identity_links`, `tenant_resource_registry`, `learning_assignments`, `learning_submissions`, `agent_memory_preferences`, `agent_memories`, `agent_approvals` | FIND |
| `ulmsAgentWorker` | `agent_approval_consumptions`, `agent_usage_records` | INSERT |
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
