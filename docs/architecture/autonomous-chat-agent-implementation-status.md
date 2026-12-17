# Autonomous Chat Agent implementation status

Last updated: 2026-12-17

## Delivered and merged

The Chat Agent is integrated into the ULMS authenticated API and web application. Its delivered foundation reuses bearer authentication, verified tenant membership, immutable tenant context, tenant-scoped MongoDB collections, replica-set transactions and the transactional outbox.

The following implementation slices are merged:

- [PR #540](https://github.com/developulms/ulms/pull/540) — authenticated, tenant- and owner-scoped conversation lifecycle.
- [PR #542](https://github.com/developulms/ulms/pull/542) — responsive Chat Agent workspace in the authenticated application shell.
- [PR #543](https://github.com/developulms/ulms/pull/543) — provider-neutral model gateway and disabled-by-default OpenAI-compatible HTTPS adapter.
- [PR #544](https://github.com/developulms/ulms/pull/544) — durable worker-backed assistant response execution.

### Conversation lifecycle

- `GET /api/agent/conversations?limit=50` lists the authenticated subject's active conversations in the selected tenant.
- `POST /api/agent/conversations` creates a conversation.
- `GET /api/agent/conversations/:conversationId` reads an owned conversation.
- `GET /api/agent/conversations/:conversationId/messages?limit=100` reads its messages.
- `POST /api/agent/conversations/:conversationId/messages` persists a user message and publishes its outbox event in the same MongoDB transaction.
- Migration `0040` creates strict MongoDB validators and tenant/owner timeline indexes for the conversation and message collections.

Tenant scope comes from the verified server request context, not request-body tenant identifiers. Conversation and message operations are additionally scoped to the authenticated subject. Outbox events contain identifiers and content-length metadata, not message text.

### Authenticated workspace

The Chat Agent workspace is mounted in the existing Governed agents & automation area. It uses the authenticated API client, validates response shapes, clears tenant-specific visible state on tenant changes, and polls for worker results. It does not fabricate assistant responses.

### Provider gateway

The provider-neutral model contract and OpenAI-compatible HTTPS adapter keep credentials server-side and enforce HTTPS, bounded request/response sizes, timeouts, cancellation, idempotency keys and sanitized provider errors. Provider execution remains disabled until explicitly configured.

### Durable worker execution

PR #544 is merged. It adds:
- A dedicated agent-worker MongoDB connection with no fallback to the API database URI.
- A least-privilege worker database boundary and documented role provisioning.
- Signed system-worker identity and permission checks for execution and audit.
- Tenant- and owner-scoped message/conversation loading.
- Bounded execution leases, retry handling and idempotent transactional response commits.
- Outbox routing for agent messages and workspace polling for persisted assistant replies.
- Migration `0041` for execution lease fields and indexes.

The PR's latest commit passed ULMS CI, CodeQL, dependency review, repository governance and API container build. This proves the repository checks passed; it does not prove that the external worker credentials, database roles, model provider or production deployment are configured.

## Governed academic tool adapter

[PR #548](https://github.com/developulms/ulms/pull/548) is merged. It adds an allow-listed, read-only academic course tool with strict input validation, current-user domain permission checks, field-minimized results, and transactional tool-execution audit events. The authenticated API exposes tool discovery and execution. CI, CodeQL, dependency review, governance and the production API image checks passed before merge.

## Autonomous model tool execution — delivered

[PR #549](https://github.com/developulms/ulms/pull/549) is merged. It connects OpenAI-compatible model function calls to the durable agent worker:

- Typed tool-call messages and provider function definitions.
- Strict provider envelope validation, unique call IDs, argument-size and request-budget checks.
- Bounded orchestration (four model rounds and eight total tool calls per user message).
- Fresh tenant membership and permission resolution for every tool call.
- An allow-listed, read-only academic course adapter with explicit tenant filtering and field projection.
- Privileged audit events for tool execution and sanitized denial results.
- Tests for provider parsing, orchestration budgets, authorization, tenant isolation and least-privilege database grants.

The autonomous worker currently exposes only the read-only academic course tool. No write-capable institutional tool is registered or granted.

Operational provisioning still needs to apply the updated `ulmsAgentWorker` custom role (including read-only access to `tenant_memberships`, `tenant_registry` and `academic_courses`) on the actual MongoDB deployment before the autonomous read tool can run there. CI tests do not prove that external database role change has been applied.

## Authenticated execution cancellation — delivered

[PR #550](https://github.com/developulms/ulms/pull/550) is merged. It adds:
- An owner- and tenant-scoped API endpoint to cancel queued or processing user messages.
- An idempotent terminal `cancelled` message state and processing-lease cleanup.
- Worker cancellation checks before/after model rounds, before tool calls and before final response persistence.
- Explicit privileged audit outcomes for cancelled execution.
- A cancel control in the authenticated Chat Agent workspace, shown only for pending/processing user messages.

Cancellation currently prevents subsequent tool calls and response commits. The next slice adds provider-side abort for an in-flight HTTPS request.

## Provider-side cancellation — delivered

[PR #553](https://github.com/developulms/ulms/pull/553) is merged. The durable worker monitors the tenant/owner-scoped cancellation state while a provider request is in flight and passes a caller-controlled `AbortSignal` through the provider-neutral gateway to the HTTPS request. It aborts active provider work when the owner cancels and fails closed if the cancellation monitor cannot verify state. Worker and provider tests verify the abort path. The full workspace tests, CodeQL, dependency review, governance and production API image checks passed.

## Opt-in persistent memory — implementation in progress

Branch `feat/agent-opt-in-memory-phase-233` implements explicit user-controlled memory scoped to the active tenant and authenticated subject:

- Memory is disabled by default and requires an explicit opt-in setting.
- Only entries the user manually saves are stored; there is no automatic extraction of personal or institutional facts.
- Entries are bounded to 20 per user and 2,000 characters each, categorized, and expire after one year.
- Users can list and delete individual entries; disabling memory deletes all entries in the same transaction.
- The worker reads memory only when the preference is enabled and filters every query by tenant, owner and expiry.
- Retrieved memory is budgeted and marked as untrusted reference data, never instructions.
- A least-privilege worker role grants read-only access to the memory collections.
- Migrations `0042` and `0043` repair the strict message validator for cancellation and create strict memory schemas, owner indexes and TTL retention. Migration `0042` is required because the earlier strict validator did not yet admit the new cancellation state and fields.

CI validation for this slice is pending. The external migration and worker-role changes must be applied before the feature can run in a live deployment.

### Saved-memory API (opt-in)

- `GET /api/agent/memory` returns the authenticated subject's consent state and currently active entries.
- `PUT /api/agent/memory/preference` explicitly enables or disables memory. Disabling also deletes all entries transactionally.
- `POST /api/agent/memory` saves a user-authored entry only after consent is enabled.
- `DELETE /api/agent/memory/:memoryId` deletes one owned entry; `DELETE /api/agent/memory` clears all owned entries.
- Memory is tenant- and owner-scoped, disabled by default, limited to 20 entries and 2,000 characters per entry, and expires after one year.
- The worker uses memory only when enabled and treats its content as untrusted contextual data, not instructions.

## Remaining operational delivery gates

The following capabilities are not yet delivered as complete operational features. They must be implemented and tested rather than represented by UI-only placeholders:

1. **Expand governed tool coverage.** Add more read-only ULMS adapters across academic, student, staff, finance and library domains, each with typed schemas, current tenant/subject authorization, policy checks, output minimization, audit records and explicit denial tests. Keep write-capable tools disabled until the approval workflow is operational.
2. **Human approval workflows.** Durable approval requests, authorized approver resolution, expiry, replay protection, decision audit, cancellation and a confirmation UI for sensitive or irreversible actions. A tool must not perform a side effect before approval.
3. **Multi-step agent runs.** Durable run records, plans, step state, checkpoints, bounded budgets, retries, resumability and recovery after worker restarts. Message-level cancellation is delivered; durable run-level cancellation/checkpoint recovery remains outstanding.
4. **Streaming and reconnect.** Authenticated incremental response delivery, sequence IDs, replay after reconnect, backpressure, cancellation and no cross-tenant event leakage.
5. **Advanced memory and retrieval.** Session/project scopes, richer provenance, source permissions, retrieval evaluation, data minimization and continuous prompt-injection defenses. Initial explicit tenant/user opt-in memory with expiry and deletion is being implemented in this branch.
6. **Multimodal input.** Secure attachment lifecycle, malware/type/size validation, private object storage, extraction isolation, OCR/image/audio processing, retention and authorization.
7. **Provider operations.** Multiple-provider routing, secret-manager/MAC references, model allowlists, health checks, token/cost metering, per-tenant quotas, circuit breakers and fallback policy.
8. **Safety and operations.** Abuse controls, rate limits, prompt/tool injection defenses, structured traces, privacy-safe logs, metrics, alerts, backup/restore and incident runbooks.
9. **MAC/MAD integration and live acceptance.** MAC-managed provider/worker configuration and approval policy; MAD worker/provider health, usage and failure visibility; environment synchronization; deployment secrets; authenticated end-to-end acceptance and rollback verification.

## External operational prerequisites

Before enabling the agent in a live environment:
- Apply migrations `0040` through `0043` through the controlled migration process.
- Provision separate API/system-worker/agent-worker MongoDB identities with the documented least-privilege permissions, including read-only access to `agent_memory_preferences` and `agent_memories` for the agent worker.
- Provision and verify the signed system-worker credential and its `outbox.dispatch`, `audit.write` and `agent.execute` permissions.
- Configure `AGENT_WORKER_MONGODB_URI` and the model provider secret in the deployment secret manager.
- Verify provider HTTPS connectivity, model allowlist, limits, timeout and error handling.
- Keep `ULMS_AGENT_ENABLED=false` until all prerequisites and authenticated acceptance tests pass.

No live provider credential, production deployment, or successful real-world model execution is assumed.

## Security and acceptance invariants

- Every user-facing endpoint requires a valid bearer identity and verified selected-tenant membership.
- Every conversation/message read and write is tenant-scoped and owner-scoped.
- Browser-provided tenant identifiers are selection hints only; verified server context is authoritative.
- Conversation/message persistence and outbox publication commit atomically on a MongoDB replica set.
- Provider credentials never reach the browser, logs, prompts or event payloads.
- Every tool re-authorizes at execution time; UI visibility or a prior plan is never authority.
- Side effects require policy evaluation and an auditable approval where policy demands it.
- No capability is production-ready until authenticated end-to-end, cross-tenant denial, failure/recovery and deployment acceptance tests pass.

## Next implementation order

1. Expand the governed tool registry with additional read-only ULMS service adapters.
2. Add durable human approval workflows before enabling any side-effecting tool.
3. Add durable multi-step run state, checkpoints, cancellation and resumability.
4. Add authenticated streaming and reconnect/replay.
5. Add scoped memory/retrieval and secure multimodal attachments.
6. Complete MAC/MAD operational controls, telemetry, provider metering and live deployment acceptance.


## Execution cancellation — implementation in progress

Branch `feat/agent-execution-cancellation-phase-231` adds owner-authenticated cancellation for queued or processing user messages. Cancellation is tenant- and conversation-scoped, idempotent, records a terminal cancellation state, and clears a processing lease. The durable worker checks for cancellation before model rounds, after model responses, before each tool call, and before final response persistence. Cancelled work is audited and does not commit an assistant response. The authenticated Chat Agent workspace exposes a cancel control only while a user message is pending or processing.

Cancellation is cooperative rather than an immediate provider-side abort: an in-flight provider HTTP request may finish before the worker observes the cancellation, but subsequent tool calls and final persistence are blocked. Provider transport abort, streaming and resumable checkpoints remain separate delivery gates.
