# ULMS Agent model-provider gateway

Status: provider-neutral gateway and an OpenAI-compatible HTTP adapter are implemented in this branch; assistant-run orchestration is not yet connected.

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

Do not place API keys in frontend variables, browser storage, source control, event payloads, or logs. Production should supply the secret through the deployment secret manager and later through MAC-managed secret references. The gateway does not expose the configured key in its public result or health surface.

## Request boundary

- Provider requests are server-side HTTPS POSTs with bearer credentials in the authorization header.
- Redirects are rejected; browser credentials are omitted; response caching is disabled.
- Request messages are bounded by count, per-message size and aggregate character budget.
- Output-token limits are bounded by server configuration.
- Requests have an abort timeout and can inherit caller cancellation.
- Provider response bodies are read with a fixed byte ceiling.
- Non-success responses, malformed payloads, empty output and unsupported response formats fail closed with sanitized errors.
- Provider response content is normalized into the provider-neutral `AgentModelResult` contract.

## Current limitations

This gateway does not yet consume outbox events, create agent runs, generate/persist assistant messages, stream tokens, route among multiple configured providers, or execute tools. Those features must be implemented in the durable agent worker/orchestrator before enabling user-facing assistant execution. Keep `ULMS_AGENT_ENABLED` disabled until the worker, governance, audit, budget and production acceptance gates are complete.
