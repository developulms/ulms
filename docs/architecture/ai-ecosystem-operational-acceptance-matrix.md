# ULMS AI ecosystem operational acceptance matrix

Last verified: 2 January 2027

This document is an evidence ledger for the AI frontend and backend. A merged code path, a passing CI run, a configured provider, and a live accepted deployment are different states. No row is considered operationally complete until its stated acceptance evidence exists.

## Current repository evidence

| Capability | Current evidence | Status | Acceptance still required |
|---|---|---|---|
| Ten AI education product experiences | Product suite and specialist-profile governance tests merged (#1355, #1391); product starter prompts wired to tenant tools (#1437); all ten server-owned specialist prompts now require tool-first tenant retrieval (#1438) | Implemented prompt/tool-use foundation | End-to-end acceptance of each product's real domain workflows, tool authorization, source citations and failure states |
| Shared authenticated Chat Agent | Conversation lifecycle, workspace, provider-neutral gateway, durable worker, cancellation, approvals, memory and streaming are merged (see implementation-status document) | Implemented foundation | Live provisioning, failure/recovery, cross-tenant denial and production acceptance |
| Read-only agent tools | Twelve bounded read-only tools are registered and contract-tested across academic, admissions, learning, enrolment and library domains | Partial | Expand domain adapters, verify each against live tenant-scoped data and policy, and prove cross-tenant denial in replica-set acceptance |
| Governed write actions | PR #1392 implements one unpublished learning-assignment draft workflow behind independent approval | Narrow capability only | Add individual reviewed adapters, execution-time authorization, audit and idempotency; no broad write authority |
| AI frontend provider status | PR #1417 merged; authenticated status is exposed in the AI product workspace, response shape is validated, status refreshes periodically and reachability limitations are explained | Implemented on main | Verify live authenticated API behavior and operational monitoring; configuration status is not a provider health probe |
| Process environment configuration authority | PR #1395 merged; supported `ULMS_AGENT_*` process settings are authoritative when present, partial/invalid configuration fails closed, and MAC is used only when no process setting exists | Implemented on main | Verify production deployment configuration and retain fail-closed startup behavior |
| MAC provider configuration policy | PR #1393 merged; bounded configuration and secret-reference policy is available | Policy foundation only | Resolve the documented persistence-shape mismatch; implement authenticated MAC controller/service, revision persistence, approval, audit/outbox, secret resolution and provider runtime binding |
| Secret management | Secret-reference metadata policy exists | Metadata only | Real secret-manager adapter, consumer authorization, rotation/revocation, no plaintext persistence or API exposure |
| Provider operations | OpenAI-compatible HTTPS adapter, bounded streaming, circuit breaker, status and token metering exist | Partial | Provider routing/allowlists, health checks, durable circuit state, rate cards, quotas, fallback and live provider tests |
| Multi-step agent orchestration | Per-message checkpoints and retry/resume exist | Partial | Durable multi-message plans, step timeline, run status, cross-device reconnect and acceptance |
| Multimodal input | Not accepted as an operational workflow | Planned/incomplete | Private object storage, malware/type/size validation, isolated extraction, OCR/image/audio processing, retention and authorization |
| MAC/MAD operations | MAC/MAD foundations and configuration policies exist | Partial | Operational configuration lifecycle, worker/provider health, usage/failure visibility, environment sync and rollback |
| Production deployment | No production AI execution is asserted by this matrix | Not accepted | Apply migrations, provision least-privilege identities, configure secret manager, verify connectivity, execute authenticated acceptance and rollback |

## Ten product-domain acceptance gates

Each product must have a product-specific workflow, not merely a prompt card or a shared chat screen.

1. **AI Lecturer** — authorized course context, learning outcomes, accessible lesson artefacts, source traceability, draft/publish separation.
2. **AI Curriculum & Discovery** — real curriculum and course data, outcome mapping, prerequisite validation, provenance, academic approval.
3. **AI Exams & Assessment** — blueprint/rubric validation, assessment security, moderation, accommodation handling, no autonomous official grading.
4. **AI Admissions** — criterion-based evidence checks, missing-document handling, explainability, protected-trait safeguards and human decision authority.
5. **AI Programme Matching** — explainable rule-based comparisons, current programme requirements, uncertainty and human oversight.
6. **AI Essay Coach** — learner-authored work, feedback provenance, academic-integrity safeguards and no undisclosed ghostwriting.
7. **AI Career Intelligence** — verified programme/skills context, transparent recommendations, privacy and non-discrimination controls.
8. **AI Student Support** — authorized student context, escalation boundaries, privacy-safe case handling and human support pathways.
9. **AI Research Intelligence** — source retrieval and citation traceability, research-data access controls, uncertainty and provenance.
10. **AI Institutional Intelligence** — authorized aggregate reporting, tenant isolation, metric definitions, privacy thresholds and reproducible evidence.

For every domain, acceptance requires: authenticated UI-to-API execution; tenant and role denial tests; real domain adapter tests; prompt/tool injection tests; bounded output and timeout tests; audit and privacy review; error/retry/cancellation coverage; and a live environment acceptance record. Product descriptions and model-generated text are not acceptance evidence.

## Parallel engineering workstreams

These workstreams proceed concurrently and share explicit integration gates:

1. AI product workspace and navigation.
2. Specialist product workflows and domain-specific UX.
3. Authenticated API contracts and response validation.
4. Domain tool registry and real academic/admissions/learning adapters.
5. Agent worker lifecycle, leases, checkpoints and multi-step plans.
6. Streaming, reconnect, cancellation and backpressure.
7. Human approval and governed write-adapter execution.
8. MAC configuration revisions, policy and approvals.
9. Secret-manager integration, rotation and consumer authorization.
10. Provider routing, allowlists, health and durable circuit state.
11. Usage metering, cost calculation, quotas and rate limiting.
12. Persistent memory, retrieval provenance and evaluation.
13. Secure multimodal attachment ingestion and processing.
14. MAC/MAD operational telemetry, configuration sync and rollback.
15. Security, privacy, audit, abuse controls and incident operations.
16. Deployment, migrations, least-privilege provisioning and live acceptance.

A workstream may be marked complete only when its code, tests, documentation, operational configuration and acceptance evidence agree.

## Release invariants

- Keep `ULMS_AGENT_ENABLED=false` until every external prerequisite and authenticated acceptance gate is satisfied.
- The browser never receives provider credentials or secret material.
- Tenant scope comes from verified server context; client-provided tenant identifiers are never authorization.
- Every tool rechecks authorization at execution time.
- A side effect requires its specific policy and approval immediately before execution; an approval record alone is not proof of execution.
- Configuration changes are revisioned, audited and published through a durable outbox; production changes require independent approval.
- Secret references are metadata only until a real authorized secret-manager adapter is connected.
- Never claim provider reachability, deployment, production readiness or live acceptance from a configured flag or status endpoint alone.
- Mirror equivalent capabilities and acceptance evidence in `helloinnovators4/ulms` without blindly copying code between repositories with different architectures.

## Immediate implementation sequence

1. Build the authenticated MAC configuration revision API and repository over the existing MongoDB registry, using trusted platform-admin identity, MFA/permission checks, optimistic concurrency, independent production approval, transactional audit and outbox.
2. Add an authorized secret-manager adapter and resolve references only inside the server-side provider boundary; do not store plaintext secrets in the configuration registry.
3. Bind the AI model configuration service to the approved MAC configuration source. Define and test precedence between explicit `ULMS_AGENT_*` process authority and MAC-managed revisions; reject ambiguous or partial configuration and fail closed.
4. Add replica-set integration tests for revision races, approval separation, audit/outbox rollback, secret-resolution denial, tenant/platform scope, startup behavior and provider activation.
5. Complete provider operations, per-tenant quotas/cost controls, durable multi-step plans and secure multimodal ingestion in parallel.
6. Complete authenticated frontend journeys for all ten products and expose truthful capability, permission, provider and worker states.
7. Provision deployment identities/secrets and migrations, then execute live end-to-end, cross-tenant denial, failure/recovery and rollback acceptance.



## Whole-ecosystem frontend coverage baseline

The primary mainline React application already has a broad authenticated shell: grouped navigation, tenant switching, workspace tabs, PWA/device surfaces, a searchable 91-module catalogue, and dedicated workspaces for selected academic, admissions, learning, records, people, finance, library, communications, AI, MAC and MAD capabilities. The shell is not equivalent to a fully operational implementation of every module.

The current `App.tsx` renderer explicitly mounts dedicated components for the AI products and Chat Agent, academic calendar/policy/timetable/attendance, course offerings, curriculum, enrolment, admissions, learning, gradebook/assessment, student profiles/results/records, staff/faculty, finance, library, communications, institutional resources, notifications, devices/offline, hosting, MAC environment/demo data/grants/audit/policies and MAD operations. Other navigation destinations are delegated to the shared `DomainWorkspace` fallback. That fallback must be audited screen-by-screen for real API operations, authorization-aware empty/error states, lifecycle actions, and accessibility; its presence is not evidence that all underlying module workflows are implemented.

The canonical `docs/modules/catalog.md` checkpoint states 91 atomic modules, all labelled In progress, zero Planned, zero fully implemented and verified. The module catalogue component derives its total/in-progress/planned counts from `MODULE_CATALOG`; the separate zero-verified indicator reflects the current repository evidence. The 16 workstreams are groupings, not additional modules. Historical status prose in `docs/modules/README.md` is inconsistent in places; use the dated canonical catalog header and row-level entries as the status authority and reconcile stale summary paragraphs rather than mixing snapshots.

### Frontend acceptance required for every module

For each of the 91 module IDs, maintain a traceable route/workspace association and record: dedicated user journeys; role-specific visibility and actions; API contract and real persistence; loading/empty/error/offline states; form validation and concurrency handling; audit/approval behavior for privileged or consequential actions; tenant-switch/sign-out state cleanup; keyboard/screen-reader/responsive accessibility; unit/contract/browser tests; and backend replica-set/security acceptance. A generic workspace card or route placeholder must remain marked partial until these criteria pass. Any unimplemented route must fail visibly and safely, never simulate successful domain operations.

### Confirmed MAC persistence contract mismatch

The existing MongoDB migration contract and the newer provider-policy contract are not yet directly compatible:

- Migrations `0058` and `0067` define `platform_configurations` as one record per `configKey` and revision, with `scope`, `tenantId`, `value`, `isCurrent`, `createdBy`, `changeReason` and `createdAt`.
- The provider policy in PR #1393 validates a configuration-set envelope containing `configSetId`, `revisionId`, `revision`, environment, Vercel references, actor/approver metadata and a bounded `values[]` collection of public values or secret references.
- The policy's envelope is not the persisted document shape in migrations `0058`/`0067`. A controller must not simply write the policy object into `platform_configurations`; doing so would conflict with the strict MongoDB validator and leave current-revision semantics ambiguous.

Before implementing the API, choose and document one canonical aggregate model: either a versioned configuration-set collection with atomic child/value records, or a deterministic mapping from each policy envelope into the existing per-key revision schema. In either case, define uniqueness, optimistic concurrency, atomic promotion of current revisions, environment/scope constraints, secret-reference storage, and migration/backfill behavior. Add migration tests against both a clean database and a database containing existing configuration records. This is a real integration blocker, not a cosmetic documentation difference.

## Verification record

- Primary repository PR #1417: five exact-head workflows passed on commit `fb405d393c61cf8dc75c3453d76e09d6946f1206`; PR remains draft.
- Primary repository PR #1393: five exact-head workflows passed on commit `d7f23cc49a4e04f8b555fe3393d33cdfb5cf4dee`; PR remains draft and is policy-only.
- Primary repository PR #1395: process-variable configuration work remains draft; it does not connect MAC persistence or a secret manager.
- Original repository PR #523: five exact-head workflows passed on commit `53f5ba8536fbebb0c4b046e3f9778445da534cd6`; PR remains draft.
- Original repository PR #522: process-variable authority work remains draft; it does not complete MAC integration.
- These checks validate proposed repository changes. They do not prove a merge, live deployment, provider connectivity or production acceptance.



### Current verification record (2 January 2027)

This record supersedes the older draft-state observations above where the same PR has since merged.

- Primary PR #1395 merged as `030666424bc72a1744d72f43fd0f618ad17ad191`: authoritative `ULMS_AGENT_*` process configuration is implemented in the primary runtime. This does not complete MAC secret orchestration.
- Primary PR #1417 merged as `b499967336d250dbe3e63e92780140998e18d96f`: authenticated provider configuration status is visible in the AI product workspace. Status is not a live reachability probe.
- Primary PR #1393 merged as `8609571328065ae3fe691c3b164a20698d68e443`: bounded MAC provider configuration policy exists. The persisted configuration aggregate mismatch described above remains an integration blocker.
- Primary PR #1419 merged as `ebecc50f713d6be89b22045f447aefd1c0d7f6e9`: provider configuration is not misrepresented as provider reachability.
- Primary PR #1437 merged as `7de3a5626eacf79cd78bb45271fe017b75c58c67`: product starter prompts are grounded in the approved tenant tools.
- Primary PR #1438 merged as `37470772923a449e0c93c7f7ef2544ba825c8af5`: all ten server-owned specialist prompts require relevant allowlisted tenant-scoped tool retrieval before asking users to supply institutional context; they require accurate citations, explicit unavailable-record disclosure and untrusted-data handling. All six exact-head checks passed. Post-merge mainline build/typecheck and CodeQL workflows were still running at the latest observation.
- Companion repository PR #535 is open with a separate safe increment: it discloses which records the companion runtime actually retrieves and prevents requests for confidential institutional records. Its exact-head CI and replica-set workflows were still running. It does not add the missing domain retrieval adapters.
- Companion repository PR #524 remains open; it is not counted as merged parity evidence.

These merges improve configuration authority, status truthfulness and tenant-tool grounding. They do **not** establish provider connectivity, live deployment, production AI execution, complete domain-specific data coverage, or operational acceptance of all ten products. The whole AI ecosystem remains **not accepted** until every product-specific frontend/API workflow, authorization and tenant-denial tests, replica-set checks, browser acceptance, operations and deployment evidence pass.

### Runtime status truthfulness parity correction (31 Dec 2026)

Two cross-repository changes now correct a misleading status label in the Chat Agent UI. The `/agent/status` response exposes provider configuration and circuit-breaker metadata; it is not a live health probe. A configured provider with a closed circuit must not be presented as reachable or available.

- Primary repository: draft PR [#1419](https://github.com/developulms/ulms/pull/1419), branch `fix/agent-runtime-status-semantics-20261231`. The UI now says “configured · circuit closed (provider reachability not verified)”; the API operation summary and regression test are aligned. At the latest check, repository governance and dependency review succeeded; continuous integration, CodeQL and frontend hosting validation were still running; API container image workflow succeeded.
- Original repository: draft PR [#524](https://github.com/helloinnovators4/ulms/pull/524), same branch name. The UI and a regression test now use the same truthful configuration wording. Its ULMS CI workflow was still running at the latest check.

Neither PR is merged. These corrections improve status accuracy only; they do not activate a model provider, establish worker health, or complete the AI platform.
