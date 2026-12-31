# ULMS Agent model-provider gateway

Status: the provider-neutral gateway, OpenAI-compatible HTTPS adapter, durable worker integration, bounded model/tool rounds, provider token streaming, usage recording and authenticated provider status are implemented and merged. This document describes the current boundary; it does not claim multi-provider routing or live production enablement.

## Configuration

The adapter is disabled by default. It performs no provider request unless `ULMS_AGENT_ENABLED=true` and a supported provider is selected.

| Variable | Purpose |
|---|---|
| `ULMS_AGENT_ENABLED` | Explicit opt-in; only the literal value `true` enables requests. |
| `ULMS_AGENT_PROVIDER` | Currently `openai-compatible`. |
| `ULMS_AGENT_BASE_URL` | Trusted operator-configured HTTPS provider base URL, without credentials, query or fragment. |
| `ULMS_AGENT_API_KEY` | Provider secret, supplied only by server-side secret management. |
| `ULMS_AGENT_MODEL` | Provider model identifier. |
| `ULMS_AGENT_TIMEOUT_MS` | Request timeout; 1,000–120,000 ms, default 30,000. |
| `ULMS_AGENT_MAX_OUTPUT_TOKENS` | Server-side completion budget; 1–8,192, default 2,048. |
| `ULMS_AGENT_CIRCUIT_FAILURE_THRESHOLD` | Consecutive provider failures before opening the process-local circuit; default 3, bounded 1–10. |
| `ULMS_AGENT_CIRCUIT_RESET_TIMEOUT_MS` | Open-circuit cooldown before one half-open probe; default 30,000 ms, bounded 1,000–300,000. |

Do not place API keys in frontend variables, browser storage, source control, event payloads, prompts or logs. Production should supply the secret through the deployment secret manager and later through MAC-managed secret references. The gateway does not expose the configured key in its public result or health surface.

## Request and streaming boundary

- Provider requests are server-side HTTPS POSTs with bearer credentials in the authorization header.
- Redirects are rejected; browser credentials are omitted; response caching is disabled.
- Request messages are bounded by count, per-message size and aggregate character budget. Persisted assistant history is clipped to the provider adapter's per-message limit while retaining the newest tail.
- Output-token limits are bounded by server configuration.
- Requests have an abort timeout and inherit caller cancellation and worker lease-loss cancellation.
- Provider response bodies are read with a fixed byte ceiling.
- Non-success responses, malformed payloads, empty output and unsupported response formats fail closed with sanitized errors.
- Provider response content is normalized into the provider-neutral `AgentModelResult` contract.
- The OpenAI-compatible adapter supports bounded server-side SSE token streaming, validates streamed tool-call fragments, enforces response/output limits and propagates cancellation.
- Provider deltas are persisted as lease-fenced partial-response snapshots at bounded intervals. The authenticated workspace can read only the current owner's partial response while the message is processing.
- The separate authenticated persisted-message event stream supports stable composite cursors and reconnect replay for committed messages. It is not the provider-token-delta transport; provider deltas use the partial-snapshot path.

## Gateway resilience and status

The gateway uses a process-local circuit breaker. By default, three consecutive provider-call failures open the circuit; after the configured cooldown, only one half-open recovery probe is allowed. A successful probe closes the circuit and resets the failure counter. Caller cancellation and downstream checkpoint-persistence failures are not misclassified as provider failures. This state is local to one process and is not distributed across replicas.

Authenticated `GET /api/agent/status` exposes only whether the provider is configured and non-secret circuit state (state, consecutive failures and retry delay). It never returns credentials.

## Worker and tool orchestration boundary

The gateway itself does not consume outbox events or own durable run state. The standalone agent worker consumes the transactional outbox event, establishes trusted tenant context, resolves current membership and permissions, restores per-message model/tool checkpoints, and invokes the gateway. The bounded orchestration loop supports up to four model rounds and eight tool calls per user turn. Tool authorization is re-evaluated at execution time against the current tenant principal; current registered tools are read-only ULMS domain adapters. Completed tool results and final responses are checkpointed under the active execution lease. Worker lease loss or owner cancellation aborts provider requests.

Provider-reported input, output and total token usage is recorded once per model round in the tenant-scoped append-only usage collection. The authenticated `GET /api/agent/usage/mine` endpoint exposes only the current subject's recent token totals and model-round summaries. Monetary cost is not inferred without a governed rate card.

## Remaining limitations and production gates

- Multi-provider routing, model allowlists across providers, provider failover and distributed/shared circuit state are not implemented.
- Tenant quotas, rate-card-based monetary cost calculation, budget enforcement and MAC-managed secret/configuration references remain outstanding.
- Durable multi-message plan orchestration and richer run timeline/status remain outstanding; current checkpoints recover a single user-message execution and its bounded model/tool rounds.
- No write-capable institutional tool is enabled. The durable approval workflow exists, but its one-time consumption gate must be connected immediately before each specifically registered side-effecting adapter.
- Secure multimodal attachment ingestion and isolated OCR/image/audio processing remain outstanding.
- Production enablement requires controlled migrations `0040`–`0049`, the dedicated least-privilege `ulmsAgentWorker` MongoDB role and user, signed system-worker identity, approval permission grants, provider secrets, configured limits, and authenticated end-to-end acceptance against the live replica set and trusted identity provider.
- Keep `ULMS_AGENT_ENABLED=false` until all deployment prerequisites, cross-tenant denial tests, failure/recovery tests and authenticated acceptance tests pass. Repository CI or an API image build is not evidence of a live provider or production deployment.

See [autonomous-chat-agent-implementation-status.md](./autonomous-chat-agent-implementation-status.md) and [agent-worker-execution.md](./agent-worker-execution.md) for the complete implementation inventory, worker lifecycle, MongoDB role provisioning and outstanding operational work.


## Mandatory MAC configuration authority

The provider gateway is a consumer of configuration; it is not an environment-variable administration surface. The ULMS-wide rule is that **all environment-variable and secret-reference management is owned by MAC**. This applies to AI provider enablement, endpoint, model, timeout/output limits, circuit-breaker policy, provider routing, tenant budgets, rate cards and future provider credentials. AI modules must not expose independent configuration screens or allow tenant users to manage platform provider secrets.

The target runtime flow is:

1. MAC creates an immutable, versioned configuration for a named AI service and environment.
2. MAC validates the provider adapter, endpoint, model allowlist, limits and secret reference.
3. Production changes require an independent approver, recent MFA and an immutable audit record.
4. A trusted server-side configuration resolver loads the approved version and resolves its secret reference through the configured vault. Secret material is held only in server memory for the provider request and is never returned to callers or persisted in configuration records.
5. The gateway consumes a typed, validated configuration snapshot with a version identifier. It must not read `process.env` as its authoritative production configuration source.
6. MAC can roll forward or roll back an approved configuration version. MAD receives read-only configuration-version, provider-readiness, usage, failure and deployment telemetry.

The `ULMS_AGENT_*` environment names listed earlier describe legacy/bootstrap process settings and must not be interpreted as permission to manage production settings outside MAC. The current `AgentModelConfigurationService` reads process environment directly; the MAC-backed persistent configuration API, secret resolver, versioned cache/invalidation and service integration are not yet implemented. Until that work is complete and accepted, production provider activation must remain disabled. A process environment override must never silently supersede an approved MAC production configuration.

## Required MAC integration acceptance

- Configuration CRUD is tenant-independent platform scope, protected by a dedicated platform-admin grant, recent MFA and audit.
- Config versions are immutable, concurrency-safe and bound to application, service, provider and environment.
- Public values and secret references are separately classified; secret values cannot be read back through MAC APIs or UI.
- Secret resolution is server-side, least-privilege, bounded, observable without leaking values, and fails closed.
- AI provider settings are synchronized to each supported hosting target through the same MAC environment-control service used by the rest of ULMS; there is no AI-only Vercel integration.
- Configuration changes trigger only the required controlled restart/redeploy, with preview verification before production promotion.
- Tests prove stale versions, missing references, cross-environment references, unauthorized actors, same-person production approval, provider timeouts and secret leakage are rejected.
