# ULMS AI implementation and operational acceptance programme

**Status:** Engineering control document; not a completion claim.  
**Applies to:** the ten principal ULMS AI product domains and their shared platform services.  
**Completion rule:** no AI domain is complete until its code, UI, tenant-safe data path, provider/runtime integration, authorization, audit, tests, operational runbook and live acceptance evidence are linked from the module register.

## 1. Current verified position

The repository README describes agent, worker, tool and approval foundations, but does not establish an end-to-end production AI service or ten operational AI products. The canonical 91-module register remains the authority for module status; all modules are currently recorded In Progress, with zero fully implemented and verified. Do not mark AI as done based on a UI, mocked provider, prompt template, merged PR or passing unit tests alone.

This programme adds an AI-specific acceptance layer. It does not replace or silently renumber the canonical 91-module catalogue.

## 2. Ten AI product domains

| Domain | Required operational capability | Required ULMS integration |
|---|---|---|
| Autonomous ULMS Lecturer | Context-aware tutoring, lesson explanation, practice generation, feedback and escalation to staff | Course spaces, curriculum, learning content, learner progress and staff permissions |
| AI Curriculum & Discovery | Curriculum mapping, outcome/competency alignment, course and resource discovery | Programme versions, course catalogue, CASE-compatible outcomes and content metadata |
| AI Exams & Assessment | Assessment drafting, item-bank assistance, rubric-aligned feedback, moderation support and integrity escalation | Assessment policy, QTI-compatible exchange, gradebook, moderation and human publication |
| AI Admissions | Applicant guidance, document checklist assistance, policy-grounded eligibility support and case summarisation | Applicant records, admissions policy, reviewer queues and audited decisions |
| AI Programme Matching | Explainable programme/course recommendations against published requirements | Applicant/student profile, programme catalogue, prerequisites and institution-owned rules |
| AI Essay Coach | Draft feedback, structure and citation coaching without undisclosed authorship or automatic grading | Assignment brief, rubric, academic-integrity policy and learner consent |
| AI Career Intelligence | Skills-gap analysis, career exploration and learning-path suggestions | Learner-controlled profile, programme outcomes, skills taxonomy and career resources |
| AI Student Support | Grounded self-service, service navigation, case triage and safe escalation | Tenant knowledge base, student services, case management and escalation queues |
| AI Research Intelligence | Literature discovery, source-grounded synthesis, research planning and citation verification | Library discovery, research repositories, source provenance and research permissions |
| AI Institutional Intelligence | Governed natural-language analytics, trend explanations and scenario support | Approved metrics, data lineage, minimum cohort thresholds and role-scoped dashboards |

All recommendations affecting admissions, progression, grades, discipline, finance, staff employment or other consequential decisions are advisory. The authorised human decision-maker remains accountable.

## 3. Shared AI platform architecture

Implement as explicit, testable services rather than embedding provider calls throughout domain modules:

1. **AI Gateway:** one server-side entry point; tenant and actor context derived from authenticated request context, never from model output or caller-supplied tenant identifiers.
2. **Provider adapters:** versioned adapters for approved hosted and institution-operated model providers. Provider credentials remain in server-side secret management; never in browser bundles, prompts, logs or repository files.
3. **Model and task routing:** policy-controlled model selection by task, data classification, residency, capability, latency and budget. Provide deterministic unavailable/fallback states; do not silently send restricted data to an unapproved provider.
4. **Prompt and workflow registry:** versioned, reviewed prompts and workflows with provenance, release history, evaluation fixtures and rollback.
5. **Retrieval layer:** tenant-scoped retrieval with document-level authorization rechecked at retrieval time, source citations, freshness and deletion propagation. Retrieval results are untrusted content, not executable instructions.
6. **Tool execution boundary:** typed allowlisted tools; server-side authorization on every invocation; actor-scoped permissions; schema validation; bounded timeouts, retries and quotas.
7. **Approval service:** immutable, short-lived, single-use approvals bound to actor, tenant, exact action, normalized parameters, expiry and nonce. Revalidate and consume atomically immediately before execution.
8. **Memory boundary:** tenant-, user- and session-scoped memory with purpose, retention, deletion and provenance controls. Never allow one tenant's memory or retrieval index to influence another tenant.
9. **Observability and cost:** structured redacted traces, provider/model/version, token and cost budgets, latency, error classes, safety events and per-tenant usage. Do not log prompts or outputs containing sensitive records by default.
10. **Evaluation service:** versioned offline and online evaluations for task quality, groundedness, citation correctness, refusal behavior, bias/fairness where relevant, prompt injection, leakage and tool-use correctness.

## 4. Security and governance invariants

- Authentication and authorization are enforced outside the model. A model-generated claim, tool call, tenant ID, role or approval flag is never authorization evidence.
- Every data read and write is scoped to the authenticated tenant and actor; cross-tenant access fails closed.
- The model receives only the minimum context needed for the current task. Sensitive fields are excluded or redacted by policy.
- Treat user text, uploaded files, retrieved documents, web pages, provider responses and tool outputs as untrusted input. Defend against direct and indirect prompt injection.
- Agents receive least-privilege tool sets. Read-only and write-capable tools are separated.
- High-impact or irreversible actions require independent policy validation, explicit human approval and, where appropriate, step-up authentication. Approval must bind to the exact action and cannot be replayed or reused after parameters change.
- Enforce hard limits for tokens, spend, calls, recursion, retries, tool-chain length and execution time.
- Fail closed if policy, approval, tenant context, audit persistence or output validation is unavailable.
- Keep an operator kill switch and auditable pause/rollback path for each agent workflow.
- Preserve institutional ownership of academic rules, decisions and tenant data. Do not train shared models on tenant data without an explicit, separately governed institutional agreement.

## 5. Frontend completion contract

Each AI domain needs a real authenticated workspace, not a decorative mock screen:

- role- and tenant-aware entry points with capability checks;
- conversation/task history scoped to the current user and tenant;
- visible source references and freshness for retrieved answers;
- explicit indication when output is generated, uncertain, incomplete or unavailable;
- clear review, edit, accept, reject and escalate flows;
- confirmation previews for actions and exact approval details for high-impact operations;
- accessible loading, streaming, error, retry, cancellation and provider-unavailable states;
- privacy controls for history, memory and data use;
- responsive desktop/mobile layouts and keyboard accessibility;
- no secrets or provider credentials in client code.

## 6. Required acceptance gates

A domain can be promoted to **Verified** only when all applicable gates pass on the exact candidate commit:

| Gate | Evidence required |
|---|---|
| Build and static checks | Frozen-lockfile install, typecheck, lint and production build |
| Unit and contract tests | Provider adapter, prompt/workflow schema, output validation and failure-path tests |
| Tenant isolation | Cross-tenant negative tests for retrieval, memory, history, tools, usage and exports |
| Authorization | Role/attribute tests for every tool and domain action; no model-controlled authorization |
| Provider integration | Live sandbox/provider test with secret-safe configuration, timeout, retry and outage handling |
| Retrieval quality | Source-level authorization, citation traceability, stale/deleted document behavior and prompt-injection fixtures |
| Human oversight | Exact-action approval, expiry, replay, parameter-change and concurrent-consumption tests |
| Safety and privacy | Sensitive-data leakage, unsafe output, refusal, retention/deletion and redaction tests |
| Cost and resilience | Budget ceilings, rate limits, bounded retries, circuit breaker and cancellation tests |
| Frontend | Authenticated browser tests for success, unavailable, error, approval, escalation and mobile/accessibility states |
| Operations | Dashboards, alerts, runbooks, incident/kill-switch drill and rollback evidence |
| Product acceptance | Named institutional owner signs off on domain-specific quality and policy boundaries |

A passing unit test or GitHub Actions workflow proves only the checks actually executed. Production acceptance additionally requires approved provider credentials, deployed environment, live tenant configuration and operational evidence. Never commit credentials or request them in source files.

## 7. Delivery sequence and parallelism

Run these tracks concurrently with dependency gates:

- **Track A — Gateway and provider adapters:** request contract, provider abstraction, model routing, quotas, redaction and health.
- **Track B — Identity, policy and approvals:** tenant context, actor authorization, tool policy, step-up and single-use approvals.
- **Track C — Retrieval and memory:** tenant-scoped indexes, document ACLs, citations, lifecycle and deletion.
- **Track D — AI domain services:** ten domain APIs/workflows using shared contracts; no direct provider SDK usage in domain controllers.
- **Track E — Frontend:** shared AI interaction components plus ten role-aware workspaces and operational states.
- **Track F — Evaluation and security:** regression corpus, adversarial fixtures, quality metrics, privacy tests and red-team exercises.
- **Track G — Operations:** provider configuration, deployment, dashboards, cost budgets, runbooks and incident controls.

Begin with the shared gateway, identity/policy, retrieval and evaluation foundations. In parallel, deliver thin vertical slices for all ten domains; then deepen each domain against its institutional workflow and acceptance criteria. Do not let a single demo domain block foundational work for the others.

## 8. Required evidence register

Maintain one record per domain with: owner; module IDs; frontend route; API endpoints; provider/model policy; data sources; tenant/role matrix; prompt/workflow versions; tool inventory; evaluation dataset/version; test run URLs; exact commit SHA; deployment environment; operational dashboard/runbook; unresolved risks; and approver.

Use only these statuses:

- **Planned:** no implementation evidence.
- **In Progress:** any partial implementation or missing acceptance gate.
- **Verified:** all required automated and human acceptance gates pass on the exact commit.
- **Production Accepted:** verified plus live deployment, approved provider configuration, operational controls and institutional sign-off.

No status may be inferred from documentation alone.

## 9. External security baseline

This programme incorporates the current OWASP AI Agent Security Cheat Sheet and OWASP guidance for agentic applications: least-privilege tools, independent authorization middleware, untrusted model outputs, exact-action human approvals, isolated execution, bounded budgets, memory isolation and adversarial testing.

References:
- https://cheatsheetseries.owasp.org/cheatsheets/AI_Agent_Security_Cheat_Sheet.html
- https://genai.owasp.org/
- https://owasp.org/www-project-application-security-verification-standard/
- https://www.nist.gov/itl/ai-risk-management-framework

## 10. Explicit non-completion declaration

This document is a delivery and acceptance contract, not implementation evidence. Until code, tests, exact-head CI, live provider integration and operational acceptance are recorded for each domain, ULMS AI remains **In Progress**. No domain is declared complete by this document.
