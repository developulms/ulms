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

## Governed tool registry — implementation in progress

The next implementation slice is on branch `feat/agent-readonly-academic-tools-phase-229` and adds a registered read-only academic course tool:

- `GET /api/agent/tools` advertises the allow-listed tool and its bounded input schema.
- `POST /api/agent/tools/academic.courses.list/execute` validates the tool ID, rejects unknown properties, and bounds status/limit inputs.
- The adapter delegates to the existing `CourseOfferingService.listCourses`, preserving its current-user `academic.course.read` authorization and verified tenant context rather than querying collections directly.
- The response is field-allowlisted to avoid exposing tenant IDs and internal creator metadata.
- Successful execution emits a tenant/actor-scoped `agent.tool.executed` outbox audit event.
- Automated tests cover allow-listing, invalid inputs, field minimization and audit metadata.

This is a first executable read-only adapter, not yet a model-invoked tool loop. The worker currently generates plain assistant responses; it does not yet select or call registry tools autonomously. The model contract, durable worker identity/delegation and end-to-end tool invocation remain explicit integration work. No write-capable tool is registered.

## Remaining operational delivery gates

The following capabilities are not yet delivered as complete operational features. They must be implemented and tested rather than represented by UI-only placeholders:

1. **Governed tool registry and execution.** Typed tool contracts and JSON-schema validation; per-tool tenant/subject authorization; policy checks at execution time; least-privilege adapters; idempotency; audit records; timeouts; output redaction; and explicit denial tests. Initial integrations should be read-only and limited to real ULMS services.
2. **Human approval workflows.** Durable approval requests, authorized approver resolution, expiry, replay protection, decision audit, cancellation and a confirmation UI for sensitive or irreversible actions. A tool must not perform a side effect before approval.
3. **Multi-step agent runs.** Durable run records, plans, step state, checkpoints, bounded budgets, retries, cancellation, resumability and recovery after worker restarts.
4. **Streaming and reconnect.** Authenticated incremental response delivery, sequence IDs, replay after reconnect, backpressure, cancellation and no cross-tenant event leakage.
5. **Scoped memory and retrieval.** Tenant/user/session scopes, provenance, source permissions, retention/deletion, retrieval evaluation, data minimization and prompt-injection defenses.
6. **Multimodal input.** Secure attachment lifecycle, malware/type/size validation, private object storage, extraction isolation, OCR/image/audio processing, retention and authorization.
7. **Provider operations.** Multiple-provider routing, secret-manager/MAC references, model allowlists, health checks, token/cost metering, per-tenant quotas, circuit breakers and fallback policy.
8. **Safety and operations.** Abuse controls, rate limits, prompt/tool injection defenses, structured traces, privacy-safe logs, metrics, alerts, backup/restore and incident runbooks.
9. **MAC/MAD integration and live acceptance.** MAC-managed provider/worker configuration and approval policy; MAD worker/provider health, usage and failure visibility; environment synchronization; deployment secrets; authenticated end-to-end acceptance and rollback verification.

## External operational prerequisites

Before enabling the agent in a live environment:
- Apply migrations `0040` and `0041` through the controlled migration process.
- Provision separate API/system-worker/agent-worker MongoDB identities with the documented least-privilege permissions.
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

1. Build the governed tool registry and execution boundary with read-only ULMS service adapters first.
2. Add durable human approval workflows before enabling any side-effecting tool.
3. Add durable multi-step run state, checkpoints, cancellation and resumability.
4. Add authenticated streaming and reconnect/replay.
5. Add scoped memory/retrieval and secure multimodal attachments.
6. Complete MAC/MAD operational controls, telemetry, provider metering and live deployment acceptance.
