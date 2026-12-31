# Autonomous Chat Agent implementation status

Last updated: 2026-12-18

## Delivered and merged

The Chat Agent is integrated into the ULMS authenticated API and web application. Its delivered foundation reuses bearer authentication, verified tenant membership, immutable tenant context, tenant-scoped MongoDB collections, replica-set transactions and the transactional outbox.

The following implementation slices are merged:

- [PR #540](https://github.com/developulms/ulms/pull/540) — authenticated, tenant- and owner-scoped conversation lifecycle.
- [PR #542](https://github.com/developulms/ulms/pull/542) — responsive Chat Agent workspace in the authenticated application shell.
- [PR #543](https://github.com/developulms/ulms/pull/543) — provider-neutral model gateway and disabled-by-default OpenAI-compatible HTTPS adapter.
- [PR #544](https://github.com/developulms/ulms/pull/544) — durable worker-backed assistant response execution.
- [PR #553](https://github.com/developulms/ulms/pull/553) — provider-side abort for owner cancellation.
- [PR #556](https://github.com/developulms/ulms/pull/556) — durable human approval workflow and reviewer UI.
- [PR #559](https://github.com/developulms/ulms/pull/559) — explicit tenant/owner-scoped opt-in persistent memory.
- [PR #557](https://github.com/developulms/ulms/pull/557) — execution lease renewal, stale-worker fencing, provider abort on lease loss and transient-failure retry hardening.
- [PR #580](https://github.com/developulms/ulms/pull/580) — provider token streaming and authenticated partial-response snapshots.
- [PR #550](https://github.com/developulms/ulms/pull/550) — owner-authenticated execution cancellation.
- [PR #592](https://github.com/developulms/ulms/pull/592) — fail-closed validation for explicitly enabled provider configuration, with five regression tests. Missing provider selection now fails startup instead of silently presenting the enabled agent as unconfigured. Repository CI, CodeQL, dependency review, governance and API container build passed before merge (merge commit `ba8438396cb1dd22070de5026e03aa80501083a5`).
- [PR #593](https://github.com/developulms/ulms/pull/593) — synchronized this implementation-status record with the provider-configuration hardening delivery; all required repository checks passed before merge (merge commit `4298294174581ff84d5d1b0e6e6731d80388c6fe`).
- [PR #594](https://github.com/developulms/ulms/pull/594) — added a worker tool-surface contract test covering all eleven advertised read-only tools, unique identifiers, strict object schemas and rejection of additional properties; required CI, CodeQL, dependency review, governance and API container checks passed before merge (merge commit `1e027f0593b62b55133272b25cc93273d663ef7f`).
- [PR #595](https://github.com/developulms/ulms/pull/595) — hardened the worker approval gate to return a detached, recursively frozen JSON payload after digest verification and one-time consumption; nested-object and array immutability regression tests were added. Required CI, CodeQL, dependency review, governance and API container checks passed before merge (merge commit `36d9d1d44cde50489b832a152b7bfc24647a6909`).
- [PR #597](https://github.com/developulms/ulms/pull/597) — made one-time approval-consumption receipt insertion and successful audit persistence atomic in one MongoDB transaction, with rollback/retry coverage when the success audit write fails. CI, CodeQL, dependency review, governance and API container build all passed before merge (merge commit `0b54ec0445c26d875dd75907b6dece80898e9a06`).
- [PR #598](https://github.com/developulms/ulms/pull/598) — synchronized this status document with the atomic approval-consumption/audit delivery (merge commit `62550f296518e837db94ea0242886a113048a1f3`).
- [PR #599](https://github.com/developulms/ulms/pull/599) — made approval expiry a bounded, conditional, tenant-scoped state transition that publishes `agent.approval.expired` in the same MongoDB transaction; regression tests cover minimized event metadata and idempotent repeated reads. All six checks on head `85c2a8cf648d36184f96411d96697590f6c025ba` passed before merge (merge commit `90aa2065fb4bba7f8e7ebc3b8fa969f69d25ccd6`).

### Conversation lifecycle

- `GET /api/agent/conversations?limit=50` lists the authenticated subject's active conversations in the selected tenant.
- `POST /api/agent/conversations` creates a conversation.
- `GET /api/agent/conversations/:conversationId` reads an owned conversation.
- `GET /api/agent/conversations/:conversationId/messages?limit=100` reads the latest bounded message window in chronological order, so active workspaces do not silently display only the oldest messages in a long conversation.
- Worker model history also clips any persisted assistant reply to the provider's 16,000-character per-message limit, retaining the newest tail so a long prior response cannot make the next turn fail.
- `POST /api/agent/conversations/:conversationId/messages` persists a user message and publishes its outbox event in the same MongoDB transaction.
- `POST /api/agent/conversations/:conversationId/messages/:messageId/cancel` cancels an owned queued/running user message with cooperative worker checks.
- Migration `0040` creates strict MongoDB validators and tenant/owner timeline indexes for the conversation and message collections.

Tenant scope comes from the verified server request context, not request-body tenant identifiers. Conversation and message operations are additionally scoped to the authenticated subject. Outbox events contain identifiers and content-length metadata, not message text.

### Authenticated workspace

The Chat Agent workspace is mounted in the existing Governed agents & automation area. It uses the authenticated API client, validates response shapes, clears tenant-specific visible state on tenant changes, and polls for worker results. While a response is active, it polls authenticated message reads every 750 milliseconds and displays only the current owner's persisted partial response while the message remains processing. It does not fabricate assistant responses.

### Provider gateway

The provider-neutral model contract and OpenAI-compatible HTTPS adapter keep credentials server-side and enforce HTTPS, bounded request/response sizes, timeouts, cancellation, idempotency keys and sanitized provider errors. Provider execution remains disabled until explicitly configured. The OpenAI-compatible adapter also supports bounded server-side SSE token streaming, validates streamed tool-call fragments, enforces response/output limits and propagates cancellation.

### Durable worker execution

PR #544 is merged. It adds:
- A dedicated agent-worker MongoDB connection with no fallback to the API database URI.
- A least-privilege worker database boundary and documented role provisioning.
- Signed system-worker identity and permission checks for execution and audit.
- Tenant- and owner-scoped message/conversation loading.
- Bounded execution leases, retry handling and idempotent transactional response commits.
- Outbox routing for agent messages and workspace polling for persisted assistant replies.
- Migration `0041` for execution lease fields and indexes.

The worker persists provider text deltas as lease-fenced partial-response snapshots at bounded intervals; final responses and completed tool results remain checkpointed before the execution continues. Migration `0048` extends the strict message validator with the bounded `partialResponse` field. The current workspace polls bounded partial-response snapshots and also consumes authenticated persisted-message events with stable composite cursors and reconnect replay. This event channel carries committed messages; provider token deltas remain delivered through the separate partial-snapshot path. The model gateway now uses a process-local provider circuit breaker with a single half-open recovery probe; authenticated `GET /api/agent/status` exposes only configuration and circuit state. Provider-reported input/output/total token usage is recorded once per model round in a tenant-scoped, append-only usage collection; no monetary cost is inferred without a configured rate card. The authenticated `GET /api/agent/usage/mine` endpoint and Chat Agent usage panel expose only the current subject's recent totals and model-round summaries. The PR's latest commit passed ULMS CI, CodeQL, dependency review, repository governance and API container build. This proves the repository checks passed; it does not prove that the external worker credentials, database roles, model provider or production deployment are configured.

## Governed academic tool adapter

[PR #548](https://github.com/developulms/ulms/pull/548) is merged. It adds an allow-listed, read-only academic course tool with strict input validation, current-user domain permission checks, field-minimized results, and transactional tool-execution audit events. The authenticated API exposes tool discovery and execution. CI, CodeQL, dependency review, governance and the production API image checks passed before merge.

## Autonomous model tool execution — delivered

[PR #549](https://github.com/developulms/ulms/pull/549) is merged. It implements the model-to-tool execution integration:

- Extends the provider-neutral model contract with typed function-call messages and tool definitions.
- Parses OpenAI-compatible tool-call envelopes with strict call-count, identifier, name and argument-size limits.
- Adds a bounded multi-round execution loop in the durable agent worker (maximum four model rounds and eight tool calls per user turn).
- Resolves the user's current tenant membership and permissions from the worker's dedicated MongoDB connection before each tool execution; stale permissions are not copied from the original HTTP request.
- Uses the worker's least-privilege database role to read only tenant membership, active tenant registry records and academic course data; it has no write grant on academic collections.
- Rechecks `academic.course.read` against a trusted, freshly resolved principal and exact tenant scope before querying courses.
- Audits tool execution through the privileged worker audit writer, and returns sanitized denial results to the model rather than leaking database or authorization errors.
- Adds provider, orchestration, tenant-isolation and authorization tests.

The worker tool path intentionally reads only the academic course, academic calendar, curriculum, course offering, organization, gradebook assessment, admissions intake, linked student identity, institutional resource registry and learning assignment collections, each with an explicit tenant filter and minimized projection. It does not enable write-capable tools. The existing authenticated API tool endpoint remains separately governed by the domain service. All required CI checks passed before merge.

Operational provisioning still needs to apply the updated `ulmsAgentWorker` custom role (including read-only access to `tenant_memberships`, `tenant_registry`, `academic_courses`, `academic_curricula`, `academic_calendars`, `academic_course_offerings`, `academic_organizations`, `academic_grade_assessments`, `admissions_intakes`, `tenant_student_identity_links`, `tenant_resource_registry`, `learning_assignments`, `learning_submissions` and `agent_approvals`, plus insert-only access to `agent_approval_consumptions` and `agent_usage_records`) on the actual MongoDB deployment before the autonomous read tool can run there. CI tests do not prove that external database role change has been applied.

## Human approval workflow — delivered (no write-capable tool enabled)

[PR #556](https://github.com/developulms/ulms/pull/556) is merged and adds the durable safety boundary for future side-effecting tools:

- Approval requests are tenant- and conversation-scoped and require `agent.approval.request`.
- Proposed action arguments are copied as bounded JSON, reject accessor-backed values, dangerous Mongo keys and sensitive property names/values, and are bound to a SHA-256 payload digest.
- Requests expire after 15 minutes and publish an outbox event in the same transaction as the approval record.
- The review queue requires `agent.approval.review`; decisions require MFA and enforce separation of duties (the requester cannot approve their own action).
- Decisions use compare-and-set updates so concurrent reviewers cannot approve/reject the same request twice.
- The worker approval gate checks tenant, tool, expiry, independent reviewer and payload integrity, then atomically inserts a unique one-time consumption receipt with the successful audit event in one MongoDB transaction. Audit-write failure rolls back the receipt, and a retry remains possible. It returns a detached JSON snapshot with recursively frozen nested objects and arrays, preventing downstream mutation of the verified approved arguments. The worker cannot mutate the approval record.
- The worker role receives only find on immutable `agent_approvals` and insert-only access to `agent_approval_consumptions`; unique receipt IDs provide one-time semantics without granting the worker permission to mutate the approved payload or decision. It cannot create/delete approval requests or write institutional academic data.
- Migration `0042` adds strict approval and consumption-receipt validators and queue/conversation indexes. Migration `0045` adds a tenant/requester timeline index for the requester status endpoint.
- The Chat Agent workspace includes a reviewer queue with explicit confirmation before approve/reject; the API enforces MFA and separation of duties independently of the UI.

This approval infrastructure is not yet wired to any write-capable tool, because no such tool is enabled. The request API rejects tools unless the registry explicitly marks them as side-effecting and approval-required; the current registry contains explicitly governed read-only academic, admissions, student-enrolment and learning tools; no write-capable institutional action tool is enabled. An approved record is not itself proof that an institutional action was executed. The next integration must invoke the one-time gate immediately before a specifically registered write adapter, then record the side-effect outcome. Consumption is deliberately at-most-once; a failed action requires a fresh approval rather than silently replaying an approved side effect. The `agent.approval.request` and `agent.approval.review` permissions must be provisioned in the tenant authorization policy before requesters or reviewers can use the endpoints.

## Requester approval status — delivered

The authenticated `GET /api/agent/approvals/mine` endpoint returns only requests created by the current subject in the verified tenant, including pending, approved, rejected and expired decisions. It requires `agent.approval.request`, bounds results to 100, and finalizes expired pending requests. The workspace refreshes this list periodically and displays decision time and reviewer note when available. This does not claim that an approved action was executed.

## Opt-in persistent memory — delivered; deployment provisioning remains

[PR #559](https://github.com/developulms/ulms/pull/559) is merged and adds explicit user-controlled memory scoped to the active tenant and authenticated subject:

- Memory is disabled by default and requires explicit opt-in.
- Only user-authored entries are stored; there is no automatic extraction.
- Entries are limited to 20 per user and 2,000 characters each, categorized, and expire after one year.
- Users can list and delete individual entries; disabling memory deletes all entries in the same transaction.
- The worker retrieves memory only when consent is enabled and filters every query by tenant, owner and expiry.
- Retrieved memory is bounded and passed as untrusted user context, not instructions.
- The agent-worker role receives read-only access to the memory collections.
- Migration `0044` creates strict schemas, unique owner preference indexing, timeline indexing and TTL retention.

The required CI checks passed before merge. Apply migration `0044` and update the agent-worker custom role before enabling memory in a live deployment.

### Saved-memory API

- `GET /api/agent/memory` returns the authenticated subject's consent state and active entries.
- `PUT /api/agent/memory/preference` enables or disables memory. Disabling also deletes all entries transactionally.
- `POST /api/agent/memory` saves a user-authored entry only after consent is enabled.
- `DELETE /api/agent/memory/:memoryId` deletes one owned entry; `DELETE /api/agent/memory` clears all owned entries.

## Remaining operational delivery gates

The following capabilities are not yet delivered as complete operational features. They must be implemented and tested rather than represented by UI-only placeholders:

1. **Governed tool registry and execution.** The bounded model-invoked function-call loop and eleven read-only domain tools are delivered: six academic tools (`academic.courses.list`, `academic.calendars.list`, `academic.curricula.list`, `academic.course-offerings.list`, `academic.organizations.list` and `academic.gradebook.assessments.list`), `admissions.intakes.list`, `academic.enrollments.mine.list` for a uniquely linked authenticated student, and `learning.assignments.list` for authorized course-offering assignments plus `learning.assignments.mine.list` for each student's own enrolled-course assignments and submission (five results maximum; instructions, responses and feedback are separately bounded), and `learning.submissions.list` for the authenticated creator's own assignment-review queue. Calendar reads require current `academic.calendar.read` authorization; curriculum reads require `academic.curriculum.read`, an active tenant programme, and a dedicated worker `find` grant on `academic_curricula`; remaining work is to expand real ULMS domain adapters and add per-tool idempotency, stronger output budgets, and end-to-end operational acceptance.
2. **Human approval workflows.** Durable request/decision/one-time-consumption backend and reviewer confirmation panel are implemented in PR #556. Remaining work is to provision approval permissions, connect the gate to each future side-effecting tool, and prove that no side effect can run before approval. No write-capable tool is currently enabled.
3. **Multi-step agent runs.** Per-message checkpoints for model rounds, tool-call definitions, completed tool results and final responses are delivered. Transient worker/provider failures resume from saved checkpoints; cancellation and terminal outcomes clear checkpoint data. Remaining work is durable multi-message plan orchestration, richer step timelines and authenticated run-status visibility.
4. **Streaming and reconnect.** Provider token deltas are delivered through lease-fenced partial snapshots; authenticated persisted-message SSE replay with stable composite cursors and same-client reconnect is implemented. Cross-device cursor persistence, explicit backpressure controls, and broader streaming acceptance remain.
5. **Advanced memory and retrieval.** Session/project scopes, richer provenance, source permissions, retrieval evaluation, data minimization and continuous prompt-injection defenses. Initial explicit tenant/user opt-in memory is delivered in PR #559.
6. **Multimodal input.** Secure attachment lifecycle, malware/type/size validation, private object storage, extraction isolation, OCR/image/audio processing, retention and authorization.
7. **Provider operations.** The OpenAI-compatible provider adapter, HTTPS and bounded streaming controls, process-local circuit breaker with a half-open recovery probe, authenticated provider status, and append-only provider-reported token metering are delivered. Remaining work includes multiple-provider routing, secret-manager/MAC references, managed model allowlists and health checks, rate-card-backed cost calculation, per-tenant quotas, durable circuit state and fallback policy.
8. **Safety and operations.** Abuse controls, rate limits, prompt/tool injection defenses, structured traces, privacy-safe logs, metrics, alerts, backup/restore and incident runbooks.
9. **MAC/MAD integration and live acceptance.** MAC-managed provider/worker configuration and approval policy; MAD worker/provider health, usage and failure visibility; environment synchronization; deployment secrets; authenticated end-to-end acceptance and rollback verification.

## External operational prerequisites

Before enabling the agent in a live environment:
- Apply migrations `0040` through `0049` through the controlled migration process. Migration `0043-agent-message-cancellation.ts` is part of the registered sequence and must not be skipped; migration `0046-admissions-intake-timeline-index.ts` adds the tenant-leading index used by bounded admissions intake reads; migration `0047-agent-execution-checkpoints.ts` enables strict bounded durable execution checkpoints; migration `0048-agent-streaming-partial-response.ts` adds bounded partial-response snapshots for authenticated token streaming; migration `0049-agent-usage-metering.ts` creates tenant-scoped provider-reported token usage records and indexes.
- Provision the dedicated `ulmsAgentWorker` MongoDB custom role from `infra/mongodb/agent-worker-role.js` (self-managed MongoDB) or create the equivalent collection-level custom role in Atlas. Assign it only to a dedicated agent-worker database user; never reuse API or system-worker credentials. The role permits scoped conversation/message processing, current membership/tenant/course/curriculum/approval/memory reads, insert-only approval-consumption receipts, and insert-only agent usage records; it does not grant institutional academic writes.
- Provision separate API/system-worker/agent-worker MongoDB identities with the documented least-privilege permissions, including `find` on `tenant_memberships`, `tenant_registry`, `academic_courses`, `academic_curricula`, `academic_calendars`, `academic_course_offerings`, `academic_organizations`, `academic_grade_assessments`, `admissions_intakes`, `tenant_student_identity_links`, `tenant_resource_registry`, `learning_assignments`, `learning_submissions`, `agent_memory_preferences`, `agent_memories` and `agent_approvals`, plus insert-only access to `agent_approval_consumptions` for the agent worker.
- Provision the tenant-scoped `agent.approval.request` and `agent.approval.review` permissions; approval decisions also require an MFA-verified principal.
- Verify the actual tenant authorization policy grants those permissions only to intended requester/reviewer roles; the presence of the approval endpoints and reviewer UI does not provision policy grants.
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

1. Provision agent.approval.request and agent.approval.review permissions; connect one-time approval consumption to explicitly registered write adapters (none are enabled yet).
2. Add durable multi-step run state, checkpoints, bounded retries and resumability; cooperative message cancellation is already delivered.
3. Persisted-message event IDs and replay are delivered by PR #586; provider token streaming and polling snapshots are delivered separately. Cross-device cursor persistence remains outstanding.
4. Add scoped memory/retrieval and secure multimodal attachments.
5. Expand read-only tool adapters; add multi-provider routing, MAC/secret-manager references, rate-card-backed cost accounting, per-tenant quotas and durable fallback policy.
6. Complete MAC/MAD operational controls, deployment configuration and live authenticated acceptance.

## Execution cancellation — delivered

PR #550 adds tenant- and owner-scoped message cancellation, idempotent terminal state, lease cleanup and an authenticated workspace control. PR #553 extends this to provider-side abort for an in-flight HTTPS request and fails closed if the cancellation monitor cannot verify current state. Provider token streaming and lease-fenced partial-response snapshots are delivered by PR #580. Ordered persisted-message replay is delivered by PR #586 separately from provider token streaming; durable multi-message plan orchestration remains outstanding.

## Execution lease hardening — delivered

[PR #557](https://github.com/developulms/ulms/pull/557) is merged. The worker renews its four-minute message lease before model rounds, tool calls and final response commit; revalidates execution ID, lease owner and expiry after asynchronous work; aborts provider requests when cancellation or lease loss is detected; and requires a matching unexpired lease in the final transactional completion update. The total execution deadline is capped at 210 seconds, below the five-minute outbox lease. Transient database, audit and infrastructure failures propagate to the outbox retry policy, while user-input and authorization denials are sanitized. The PR head passed ULMS CI, CodeQL, dependency review, repository governance and production API image build. This is repository validation, not live deployment acceptance.


## AI ecosystem delivery checkpoint — 31 December 2026

This checkpoint supplements the earlier implementation inventory; it does not supersede the live acceptance gates above.

### Additional merged deliveries

- [PR #1355](https://github.com/developulms/ulms/pull/1355) — ten-domain AI education product suite and product-specific frontend experiences. These are product experiences over shared foundations, not proof that each domain has completed end-to-end operational acceptance.
- [PR #1391](https://github.com/developulms/ulms/pull/1391) — regression tests for ten registered specialist profiles, distinct prompts, reviewed read-only tool allowlists and human-governance boundaries.
- [PR #1392](https://github.com/developulms/ulms/pull/1392) — one narrowly scoped side-effecting workflow: create an unpublished learning assignment draft only after independent MFA-protected review, payload-digest verification, current permission recheck and transactional execution/outbox. It does not publish the assignment or authorize other write actions.

### Provider configuration policy follow-up

- [PR #1393](https://github.com/developulms/ulms/pull/1393) adds a bounded MAC provider-configuration policy. Its source-generation newline defect was corrected in commit `d7f23cc49a4e04f8b555fe3393d33cdfb5cf4dee`.
- At this checkpoint, the production API image build, dependency review and governance checks on that exact commit passed. Workspace install/typecheck/build and TypeScript/JavaScript analysis were still running. The PR remains draft and must not be merged until all required checks pass and the policy is integrated with actual MAC persistence, secret resolution and provider activation.

### Explicit completion status

ULMS AI is **not complete**. The ten product experiences and shared agent foundation are substantial merged work, but production provider activation, MAC/MAD operations, multi-provider routing, tenant quotas and rate-card cost controls, durable multi-message plans, secure multimodal ingestion, broader governed domain actions, live database/worker/identity provisioning, cross-tenant security acceptance and authenticated production end-to-end acceptance remain open. Keep `ULMS_AGENT_ENABLED=false` until the documented prerequisites and acceptance invariants are satisfied. No live provider execution or production deployment is claimed by this repository checkpoint.


### Cross-repository parity work — 31 December 2026

The original `helloinnovators4/ulms` repository has a separate AI runtime and provider gateway; it is not yet a byte-for-byte or feature-for-feature mirror of `developulms/ulms`. A focused parity change is under review in [helloinnovators4/ulms PR #518](https://github.com/helloinnovators4/ulms/pull/518): a process-local provider circuit breaker with bounded failure/cooldown settings, a single half-open recovery probe, cancellation-aware accounting, status visibility, regression tests and operational documentation. At this checkpoint, its CI jobs were queued/in progress; do not treat it as merged or accepted until all checks pass. This parity change does not close the larger repository reconciliation, MAC integration or live acceptance gaps.


## Operational provider status visibility — frontend slice (2026-12-31)

The AI education products discovery workspace now reads the authenticated `GET /api/agent/status` projection and validates its response before rendering provider configuration state. It distinguishes loading, configured, not-configured and unavailable states, refreshes the projection every 15 seconds while mounted, and cancels polling on unmount. The projection is configuration/circuit metadata only; it does not expose credentials or assert provider reachability, worker health, external database-role provisioning, product connector coverage or production readiness.

The frontend regression suite also checks that the ten product identifiers remain aligned with the backend's canonical product-profile registry. This is a visibility and contract-regression improvement, not completion of the ten AI product workflows. Persistent MAC-backed provider configuration, secret resolution, external worker provisioning, live provider connectivity and authenticated tenant end-to-end acceptance remain separate release requirements. The implementation is submitted in draft PR #1417 and is not considered merged until its review and merge lifecycle completes.
