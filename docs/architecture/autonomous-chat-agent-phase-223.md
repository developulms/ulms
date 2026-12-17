# Autonomous Chat Agent — capability gap assessment and delivery contract (Phase 223)

**Assessment date:** 2026-12-17  
**Baseline:** `developulms/ulms` default branch `main`  
**Status:** Assessment and implementation contract; no Chat Agent capability is claimed as implemented by this document.

## Executive finding

The current repository provides a React/Vite application shell, a NestJS/Fastify API shell, OIDC browser sign-in and tenant-session foundations, MongoDB transaction/outbox foundations, and background-worker security foundations. The inspected default-branch source tree does not contain a Chat Agent UI, agent orchestration service, LLM/provider adapter, tool registry, conversation API, agent memory store, approval workflow, or agent execution worker.

This is a capability gap, not a reason to introduce a parallel application or bypass ULMS foundations. The Chat Agent must be implemented as a first-class, tenant-aware ULMS capability and integrated with existing identity, authorization, audit, MongoDB and event infrastructure.

## Evidence inspected

- `README.md` and `docs/roadmap/README.md`: describe current platform foundations and explicit in-progress/planned boundaries; no Chat Agent workstream is registered.
- `services/api/src/main.ts` and `services/api/package.json`: NestJS/Fastify API bootstrap with MongoDB driver; no AI/LLM SDK or agent runtime dependency is declared.
- `apps/web`: React/Vite workspace; recursive default-branch tree search found no chat, conversation, memory, agent, LLM or orchestration implementation.
- `services/api`: recursive default-branch tree search found no agent, chat, conversation, memory, LLM or orchestration implementation.
- Existing identity, tenant isolation, transaction/outbox and worker documentation is the required integration baseline, not a substitute for agent implementation.

This is a source-tree and documentation assessment. It is not a runtime test, provider connectivity test, deployment test, or proof that no external prototype exists outside the inspected repository.

## Product boundary

Deliver one integrated, multi-dimensional ULMS Chat Agent with:

1. A responsive, accessible chat workspace with conversation history, streaming response states, attachments/multimodal affordances only where backed by configured providers, and clear task/run status.
2. Tenant-scoped conversations, messages, attachments metadata, user preferences and memory controls. No cross-tenant retrieval or implicit global memory.
3. An orchestration runtime that plans bounded tasks, selects allowed tools, enforces step/time/token budgets, supports cancellation, persists checkpoints and resumes safely.
4. Provider-neutral model adapters with explicit configuration, health checks, timeouts, retry policy, structured-output validation and cost/usage telemetry. Provider credentials must come from the approved secret-management path; never from browser storage or committed configuration.
5. A typed tool registry with per-tool schemas, tenant/user authorization, least-privilege execution, idempotency, rate limits, output validation and audit evidence.
6. Human approval gates for external side effects, privileged operations, financial actions, destructive changes, permission changes and other policy-defined sensitive actions. The model cannot approve its own request.
7. Durable execution using the existing worker identity and event/outbox patterns; no unverified job payload may select its tenant or permissions.
8. Retrieval/memory with explicit scope, provenance, retention/deletion policy, consent controls and prompt-injection-resistant treatment of retrieved content as untrusted data.
9. Observability for traces, model/provider errors, tool outcomes, latency, token/cost usage, queue depth, retries and dead letters, with secrets and sensitive message content excluded or redacted.
10. Production deployment, migration, backup/restore, abuse controls, security review and end-to-end acceptance evidence.

## Required architecture seams

- **Web:** Chat workspace and typed API client under `apps/web`; use the existing OIDC session and verified tenant-selection flow. Never trust a tenant identifier supplied only by the browser.
- **API:** dedicated NestJS feature modules for conversations, messages, runs, provider configuration, tools, approvals and memory. Controllers derive principal and tenant from verified request context.
- **Persistence:** MongoDB collections with tenant-scoped repository boundaries, validated schemas, versioned migrations and controlled indexes. Use transactions for state changes that must commit atomically with outbox events.
- **Execution:** separate worker entry point with a dedicated system identity, narrow permissions, verified signed job envelope, bounded execution and audited lifecycle. Do not execute arbitrary model-generated code.
- **Events:** transactional outbox for durable run lifecycle and integration events; idempotent consumers and replay/dead-letter controls.
- **Providers:** provider-neutral interfaces and explicit adapters. A provider is not operational until credentials, network access, model policy, timeout/retry behavior and live acceptance tests are configured.
- **Governance:** role/attribute policy checks on every read and action; approvals are server-enforced and single-use/expiring; all consequential actions are attributable to the initiating user and executing worker.

## Capability acceptance matrix

| Capability | Current evidence on inspected main | Acceptance required before marking operational |
|---|---|---|
| Chat UI and streaming | Not found | Authenticated browser E2E; reconnect, cancellation, errors, accessibility and mobile checks |
| Conversation API | Not found | HTTP integration tests; tenant isolation, ownership, pagination and concurrency |
| Model/provider adapters | Not found | Contract tests plus live credential-gated provider smoke test |
| Agent planner/runtime | Not found | Deterministic bounded-run tests, malformed-output tests, cancellation and recovery |
| Tool registry/execution | Not found | Schema validation, authorization matrix, idempotency, rate-limit and audit tests |
| Human approvals | Not found | Deny-by-default, expiry, replay prevention, approver separation and side-effect integration tests |
| Memory/retrieval | Not found | Scope isolation, provenance, injection tests, retention and deletion acceptance |
| Durable workers | Existing generic worker/outbox foundations only | Agent-specific signed job, least-privilege worker, retry/dead-letter and restart-resume tests |
| Usage/observability | Not found for agent | Redacted traces, provider/tool metrics, cost limits and alert verification |
| Production readiness | Not established | Deployment, secrets, provider, database, backup/restore, security and live E2E evidence |

## Delivery order and gates

### A. Contracts and security boundary
Define conversation/run/message/tool/approval/provider/memory contracts; threat model; tenant and principal propagation; data classification; budgets; audit events; migration plan. Gate: architecture and security tests agree on the same policy boundary.

### B. Vertical slice
Implement authenticated create/list/read conversation, persist messages, stream a provider response through a provider interface, cancel a run, and render explicit failure states. Gate: browser-to-API-to-MongoDB integration test under two tenants proves isolation.

### C. Governed tools and approvals
Implement tool registry, policy evaluation, approval lifecycle and idempotent execution. Gate: negative authorization matrix and approval replay/expiry tests pass; side effects cannot occur without server-verified approval.

### D. Durable autonomy and memory
Add bounded planning, checkpoints, worker execution, retry/dead-letter/recovery, scoped memory and retrieval. Gate: crash/restart, duplicate delivery, budget exhaustion, prompt injection and cross-tenant retrieval tests pass.

### E. Operational readiness
Add telemetry, provider cost limits, rate limits, abuse controls, secret rotation, backup/restore, deployment and runbooks. Gate: credential-gated live provider and authenticated production-like E2E acceptance pass.

## Non-negotiable safety and correctness rules

- Fail closed when tenant, principal, permission, provider configuration or approval cannot be verified.
- Never allow the model to create or elevate its own permissions, choose a trusted tenant context, approve its own sensitive action, or bypass server policy.
- Treat user messages, files, web pages, tool outputs and retrieved memory as untrusted input.
- Never expose secrets, raw credentials, private cross-tenant data or internal reasoning traces to the user.
- Enforce maximum run duration, steps, tool calls, payload size, concurrency and provider spend.
- Use idempotency keys and durable run states for all retryable external side effects.
- Keep an honest distinction between implemented, tested, provider-connected, deployed and production-verified.

## Immediate next implementation slice

Start with contracts and a thin authenticated conversation vertical slice in the existing `services/api` and `apps/web` workspaces. Reuse verified OIDC principal/tenant context and MongoDB repository conventions. Do not add a model provider SDK until the provider interface, secret source, supported deployment environment and credential-gated test path are defined. Do not claim autonomy from a static chat mock or a single unbounded model call.

## Completion definition

The Chat Agent is complete only when every row in the acceptance matrix has evidence on the release candidate, the authenticated multi-tenant E2E journey passes, the configured provider and approved tools work in the target deployment, and operations/security runbooks are verified. Documentation, scaffolds, mocked responses and CI-only tests do not establish production completion.
