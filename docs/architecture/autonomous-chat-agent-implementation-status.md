# Autonomous Chat Agent implementation status

Last updated: 2026-12-17

## Delivered foundation

The Chat Agent is being implemented inside the existing ULMS API and authenticated web application. It reuses the platform's global bearer authentication guard, verified tenant-membership guard, immutable tenant context, tenant MongoDB collection boundary, MongoDB replica-set transaction helper, and transactional outbox.

The first backend vertical slice is merged in PR [#540](https://github.com/developulms/ulms/pull/540):

- `GET /api/agent/conversations?limit=50` lists the authenticated subject's active conversations in the selected tenant.
- `POST /api/agent/conversations` creates a conversation.
- `GET /api/agent/conversations/:conversationId` reads an owned conversation.
- `GET /api/agent/conversations/:conversationId/messages?limit=100` reads its messages.
- `POST /api/agent/conversations/:conversationId/messages` persists a user message and publishes an outbox event in the same MongoDB transaction.
- Migration `0040` creates strict MongoDB validators and tenant/owner timeline indexes for `agent_conversations` and `agent_messages`.

Tenant identifiers are never accepted from request bodies. Tenant scope is derived from the verified request context, and each conversation read/write is additionally scoped to the authenticated subject. Message text is stored in the tenant-scoped message collection; the outbox event contains only identifiers and content-length metadata.

The API PR passed the repository's TypeScript typecheck, workspace build, full API/web test workflow, CodeQL, dependency review, repository governance and API container build.

## Model-provider gateway

The provider-neutral model gateway and disabled-by-default OpenAI-compatible HTTPS adapter are merged in PR [#543](https://github.com/developulms/ulms/pull/543). The adapter keeps credentials server-side, enforces HTTPS, request/response size bounds, timeouts, cancellation, idempotency keys and sanitized provider errors. It does not generate user-facing responses on its own.

## Web workspace

This branch adds the responsive Chat Agent workspace under the existing Governed agents & automation navigation:

- Tenant changes remount the workspace and clear the previous tenant's visible state.
- Conversation and message responses are shape-validated before rendering.
- Conversation creation, history selection and user-message submission use the authenticated API request client.
- The UI reports the real runtime boundary and does not fabricate assistant replies.

The web workspace is proposed in PR #542 and is not yet merged.

## Worker execution phase

The durable worker-backed response path is proposed in [PR #544](https://github.com/developulms/ulms/pull/544). It adds a dedicated agent-worker MongoDB identity, a verified system-worker permission gate, tenant-scoped message loading, execution leases, idempotent response commits, outbox routing and UI polling. It is not operational until the PR passes CI, is merged, migration 0041 is applied, the two dedicated worker database users and signed worker credential are provisioned, and provider configuration is deliberately enabled.

## Not yet operational

Persisted conversation handling is not the same as an autonomous assistant. The following are still explicit delivery gates:

1. **Model-provider gateway:** provider-neutral contracts and a disabled-by-default HTTPS adapter are merged. Multiple-provider routing, secret-manager/MAC references, token/cost metering and health checks remain.
2. **Agent runtime and workers:** single-response outbox execution and lease-based idempotency are being implemented. Multi-step run state, planning/execution checkpoints, cancellation and resumability remain.
3. **Responses and streaming:** assistant message generation, incremental delivery, reconnect/replay, error states and cancellation.
4. **Governed tools:** typed tool registry, tenant/subject authorization, least-privilege execution, schemas, audit evidence, idempotency and policy enforcement.
5. **Human approvals:** approval queue and explicit confirmation for sensitive or irreversible actions.
6. **Memory and retrieval:** tenant/user/session scopes, provenance, permissions, retention, deletion, retrieval evaluation and prompt-injection defenses.
7. **Multimodal input/output:** secure attachment handling, file extraction, image/audio processing and modality-specific limits.
8. **Operational controls:** metrics, traces, redaction, abuse controls, quotas, provider cost accounting, alerts, backups and recovery.
9. **Platform integration:** MAC configuration and approval controls, MAD health/usage visibility, deployment secrets, environment synchronization and production acceptance tests.

No model provider or credential is assumed to be configured. Until a provider adapter and worker are implemented and connected, the UI can persist user messages but cannot generate assistant responses. The workspace intentionally displays this limitation.

## Security and acceptance invariants

- Every user-facing endpoint requires a valid bearer identity and a verified selected-tenant membership.
- All conversation and message reads are tenant-scoped and owner-scoped.
- A browser-supplied tenant ID is only a selection hint validated by the identity and tenant guards; it is never trusted as authority.
- Conversation/message persistence and their outbox events must commit atomically on a MongoDB replica set.
- Provider credentials and secrets must never be returned to the browser, written to logs, or included in prompts/events.
- Tool execution must re-authorize at execution time, not rely solely on the UI or an earlier plan.
- Side-effecting tools require explicit policy evaluation and approval where configured.
- No phase is production-ready until authenticated end-to-end tests, cross-tenant denial tests, failure/recovery tests and deployment verification pass.

## Next implementation order

1. Merge and validate the authenticated Chat Agent workspace.
2. Implement provider contracts and a secure, disabled-by-default provider adapter.
3. Connect a durable agent worker to the outbox with tenant context and worker audit identity.
4. Generate and persist assistant responses, then add streaming and run cancellation/recovery.
5. Add governed tools, approvals, scoped memory/retrieval and multimodal support.
6. Wire MAC/MAD controls, operational telemetry and live deployment acceptance.
