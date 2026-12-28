# ULMS AI Education Ecosystem — Global Technology and GitHub Repository Research Master Register

**Research baseline:** 2026-12-28  
**Status:** Research baseline / candidate catalogue; not an approval to deploy third-party software.  
**Project:** ULMS — University Learning Management System  
**Positioning:** One Connected University Ecosystem

> **Strategic decision:** Do not begin by building 15 disconnected AI applications. Establish the shared intelligence infrastructure first, then build the products on top of it using the best verified global technologies. The objective is an original ULMS AI Education Ecosystem that combines strengths of international education platforms while delivering a unified, institution-owned university intelligence system.

This register complements the broader [ULMS Global Ecosystem Research and Implementation Audit](./ULMS-global-ecosystem-research-and-implementation-audit-2026-12-25.md). It is a structured first-stage global research baseline. “No omission” is treated as a continuing discovery obligation, not a claim that every worldwide product, publication or repository has been found. Product features, project maintenance, releases, licences and security status change; re-verify before adoption.

## 1. Executive architecture decision

ULMS already has an approved foundation: React, TypeScript, Vite and Tailwind for the web/PWA; Node.js/TypeScript with NestJS and Fastify for APIs/workers; MongoDB-native persistence; tenant-scoped repositories; RBAC/ABAC; provider adapters; durable events/outbox; MAC/MAD governance; IndexedDB, Service Workers and offline synchronization. The AI ecosystem must fit this foundation rather than introduce an unrelated parallel platform.

### Shared Intelligence Core — build first

1. **AI gateway and model-provider abstraction:** policy-based routing, multiple cloud/self-hosted providers, model/version registry, fallback, rate limits, budgets, redaction and per-tenant metering.
2. **Identity, tenant and policy context:** server-derived institution, user, role, course, purpose and data-access scope; deny-by-default authorization.
3. **Agent/workflow orchestration:** durable, resumable workflows, tool allowlists, idempotency, retries, approval gates and human handoff.
4. **Knowledge and retrieval services:** approved-source registry, ingestion, parsing, chunking, embeddings, hybrid retrieval, metadata filters, citations, provenance and freshness.
5. **Learner intelligence:** diagnostic assessment, prerequisite/competency graph, mastery estimates, misconception tracking and explainable recommendations.
6. **Safety and governance:** prompt-injection isolation, data-loss prevention, model risk tiers, age/accessibility safeguards where relevant, audit, retention and appeals.
7. **Evaluation and observability:** pedagogical evaluation, retrieval/citation quality, red-team tests, model/provider traces, latency, reliability and cost.
8. **Multilingual, voice and offline adapters:** staged language support, speech interfaces and low-bandwidth/offline modes with explicit data-sync rules.
9. **Integration contracts:** versioned ULMS APIs/events; OIDC/SSO; LTI 1.3; standards-based credentials. ULMS remains authoritative for academic and administrative records.

### Architecture guardrails

- AI output is advisory unless an explicitly authorized institutional workflow accepts it. AI must not silently change grades, admissions decisions, progression, fees, official records or credential status.
- Do not allow model providers, agents, retrieval services or plugins direct database access. Use authorized, versioned ULMS service contracts.
- Never trust a browser-supplied tenant identifier. Resolve tenant and permission context on the server and re-check at every resource/tool boundary.
- Do not treat vector-store filters as the sole authorization control.
- Do not use a single LLM conversation as a substitute for a learner model, assessment engine, curriculum, academic workflow or human educator.
- Do not install all candidate frameworks. Select a small, measured stack and avoid overlapping orchestration, retrieval and persistence layers.
- No third-party candidate is production approved by this register.

## 2. Global product and competitor register

| Product / organisation | Global capability benchmark | ULMS response / learning |
|---|---|---|
| Khanmigo / Khan Academy | Socratic AI tutoring, teacher support, guided writing and learning practice. | Benchmark AI Teacher, Teacher Copilot and Essay Coach; ground in institution-approved materials and local curriculum. https://www.khanmigo.ai/ |
| Google Gemini for Education | Multimodal AI and classroom/teacher productivity integrations. | Benchmark multimodal lesson support; retain vendor-neutral model routing. https://edu.google.com/ |
| Coursera Coach | Course-contextual explanations, summaries, practice and career support. | Benchmark course-aware assistant and learning-to-career connection. https://www.coursera.org/ |
| ALEKS | Adaptive assessment and knowledge-space/prerequisite modelling. | Benchmark diagnostic assessment and mastery progression; an LLM alone is not an adaptive learning engine. https://www.aleks.com/about_aleks/research_behind |
| Carnegie Learning MATHia | Step-level tutoring, feedback and educator progress insights. | Benchmark granular feedback and teacher analytics; validate outcomes by discipline. https://www.carnegielearning.com/ |
| Duolingo Max | Conversational roleplay and voice-based language practice. | Benchmark voice practice; make voice optional, accessible and cost-aware. https://blog.duolingo.com/duolingo-max/ |
| Microsoft Education | Enterprise productivity, identity and AI-enabled education workflows. | Benchmark institutional integration and governance; avoid single-vendor lock-in. https://www.microsoft.com/en-us/education |
| Arizona State University AI | Institution-level AI adoption, faculty enablement, experimentation and governance. | Benchmark university AI governance and evidence-led deployment. https://ai.asu.edu/ |
| Moodle | Open-source LMS with plugin ecosystem and evolving AI provider/placement subsystem. | Benchmark extensibility and pluggable AI; do not assume its architecture meets all ULMS requirements. https://moodle.org/ |
| Open edX | Open learning platform with Studio authoring, LMS delivery and modular extension patterns. | Benchmark authoring, delivery and API/MFE separation. https://openedx.org/ |
| Kolibri / Learning Equality | Offline-first learning platform and local content distribution. | High-priority reference for low-connectivity African deployments. https://learningequality.org/kolibri/ |

This is a category benchmark, not a definitive market ranking. Pricing, regional availability, product names and features require fresh vendor verification.

## 3. International research and academic evidence register

| Source | Evidence / finding | ULMS implication and limitation |
|---|---|---|
| OECD, *Digital Education Outlook 2026* | GenAI can support tutoring, feedback and some teacher/system tasks; pedagogical design and learner agency matter, and direct answer-giving can encourage over-reliance. | Build scaffolded/Socratic tutoring, teacher controls and reflective learning. Evidence is emerging; do not promise guaranteed gains. https://www.oecd.org/en/publications/oecd-digital-education-outlook-2026_062a7394-en.html |
| World Bank working paper (2026), *Can EdTech Close Learning Gaps?* | Meta-analysis reports positive average effects for adaptive/AI interventions; reviewed evidence did not include low-income settings and cost reporting was sparse. | Run Uganda/Africa pilots with comparison groups and cost-per-learning-gain. Global averages do not prove local efficacy or affordability. https://thedocs.worldbank.org/en/doc/2fba81cd6cd60d2f54532fc7062395fb-0050062026/ |
| 2025 systematic review of AI-driven intelligent tutoring systems | 28 studies and 4,597 learners; generally positive effects, with calls for larger and longer studies and ethical research. | Use longitudinal and comparative evaluation; transfer to university/African settings must be tested. https://www.nature.com/articles/s41539-025-00320-7 |
| 2026 systematic review of LLMs in education | Review of empirical studies identifies tutoring as a major use alongside over-reliance, fairness, privacy and technical risks. | Maintain a risk and evidence register for each product. https://www.sciencedirect.com/science/article/pii/S2666920X25001699 |
| UNESCO AI Competency Framework for Students | 12 competencies across human-centred mindset, ethics, AI techniques/applications and AI system design; Understand/Apply/Create progression. | Use as a curriculum design spine for AI Discovery Academy. https://www.unesco.org/en/articles/ai-competency-framework-students |
| UNESCO AI Competency Framework for Teachers | 15 competencies across five dimensions, including AI pedagogy and professional learning. | Build teacher training and responsible classroom-use pathways. https://www.unesco.org/en/articles/ai-competency-framework-teachers |
| UNICEF EdTech for Good Framework 2.0 | Framework for educational soundness, safety, transparency, contextual relevance and accessibility. | Apply as product lifecycle/procurement quality gate. https://www.unicef.org/digitaleducation/edtech-for-good |

**Evidence interpretation:** promising results are not a substitute for local validation. Track learning outcomes, retention, subgroup effects, educator workload, accessibility, safety and total cost of ownership.

## 4. GitHub repository master catalogue

The following is a curated candidate list from the initial discovery round. License values are indicative and must be rechecked at the exact tag/commit and across dependencies, assets, model weights and datasets. Repository existence does not establish maintenance, security or production suitability.

| ID | Repository | Purpose / potential use | Indicative licence / status | Initial disposition |
|---|---|---|---|---|
| R01 | https://github.com/moodle/moodle | LMS, course delivery, plugins and AI subsystem reference. | GPL-3.0 | Adapt patterns/interoperability; no wholesale adoption decision. |
| R02 | https://github.com/openedx/openedx-platform | LMS + Studio/CMS, modular platform and React MFEs. | AGPL-3.0 | Architectural reference; assess copyleft and operating complexity. |
| R03 | https://github.com/learningequality/kolibri | Offline-first learning/content delivery. | Verify current release | Reuse offline patterns; evaluate deployment fit. |
| R04 | https://github.com/frappe/education | Education ERP: students, teachers, admissions, fees, courses, scheduling and exams. | AGPL-3.0 (verify) | Workflow reference; selectively adapt concepts. |
| R05 | https://github.com/GibbonEdu/core | School administration and learning management. | GPL-3.0 | Reference only; school-centric. |
| R06 | https://github.com/francoisjacquet/rosariosis | Student information system. | GPL-2.0 | Reference only; scope and maintenance audit needed. |
| R07 | https://github.com/OS4ED/openSIS-Classic | Student information system. | Verify current | Reference only; security/maturity review needed. |
| R08 | https://github.com/openedx/XBlock | Extensible courseware components. | Apache-2.0 (verify) | Adapt extension concepts if needed. |
| R09 | https://github.com/course-code-framework/coursecode | AI-assisted course authoring and learning-content exports. | Verify exact licence | Evaluate formats, maturity and content rights. |
| R10 | https://github.com/CAHLR/OATutor | Adaptive tutoring and Bayesian Knowledge Tracing concepts. | MIT | Adapt learner-modelling ideas after maintenance and outcome review. |
| R11 | https://github.com/microsoft/moodle-ai-assistant | Moodle course-aware RAG assistant and educator analytics. | MIT; alpha release described in README | Reference/prototype only until production hardening. |
| R12 | https://github.com/langchain-ai/langgraph | Stateful agent/workflow orchestration, persistence and human-in-loop. | MIT | Primary orchestration candidate for comparative proof-of-concept. |
| R13 | https://github.com/run-llama/llama_index | Document ingestion, indexing and retrieval/agent workflows. | MIT | Candidate RAG framework; compare with Haystack. |
| R14 | https://github.com/deepset-ai/haystack | Modular RAG pipelines, agents and production integrations. | Apache-2.0 | Alternative primary RAG framework; avoid unnecessary duplication. |
| R15 | https://github.com/langgenius/dify | Visual AI app/workflow/RAG platform and self-hosting. | Verify edition/component terms | Prototype/reference; audit tenant isolation and governance. |
| R16 | https://github.com/qdrant/qdrant | Vector database, hybrid search and metadata filtering. | Apache-2.0 | Candidate retrieval store; authorization remains ULMS responsibility. |
| R17 | https://github.com/open-webui/open-webui | Self-hosted AI interface for local/API models. | Verify current licence | Internal evaluation interface, not ULMS product UI. |
| R18 | https://github.com/promptfoo/promptfoo | LLM evaluation, red teaming and regression testing. | MIT | Reuse in CI/CD evaluation. |
| R19 | https://github.com/Future-House/paper-qa | Research literature RAG with citations. | Apache-2.0 | Adapt after citation and evidence-quality testing. |
| R20 | https://github.com/FlowiseAI/Flowise | Visual LLM workflow builder. | Archived in 2026 per discovery result; recheck | Do not choose as new production dependency while archived. |
| R21 | https://github.com/Schroedinger-Hat/certo | Open Badges 3.0 / W3C Verifiable Credentials. | AGPL-3.0 | Evaluate standards fit; consider ULMS-native issuer. |
| R22 | https://github.com/1EdTech/openbadges-specification | Open Badges specification. | Check repository terms | Reuse standard, not necessarily implementation code. |
| R23 | https://github.com/1EdTech/ltibootcamp | LTI integration examples and training. | Verify exact licence | Reuse as test/learning reference. |
| R24 | https://github.com/1EdTech/LTI-bootcamp-python | Python LTI examples. | Verify exact licence | Reference only; production hardening required. |

### Additional repository discovery queue — not yet audited or approved

Assessment/proctoring: TAO, Safe Exam Browser. Learning records/analytics: Learning Locker, xAPI and Caliper implementations. Research: OpenAlex and Semantic Scholar clients, Zotero integrations. Developer/simulation: JupyterHub and sandboxed code execution. Speech/language: Whisper, Piper, NLLB. Model serving/routing: vLLM, Ollama, Hugging Face Transformers, LiteLLM. Governance/observability: Langfuse, Arize Phoenix, OpenTelemetry, NeMo Guardrails, Guardrails AI. Durable workflows: Temporal, Celery, BullMQ. Document processing: Unstructured, Apache Tika, Docling. Identity: Keycloak and OIDC libraries. These are a discovery backlog, not verified dependencies.

## 5. Repository-by-repository technical assessment

| Repository / group | Strength to test | Open risks / required audit |
|---|---|---|
| Moodle / Open edX | Mature course delivery, authoring, extension and standards ecosystems. | Architecture fit, tenant boundary, upgrade path, data migration, copyleft and operating cost. |
| Kolibri | Offline-first content distribution. | University SIS/assessment gaps, sync conflicts, edge-device support and local administration. |
| Frappe Education / Gibbon / RosarioSIS / openSIS | Useful education lifecycle models. | Scope fit, security posture, framework age, tenant model, data export and licence implications. |
| CourseCode / XBlock | Reusable content components and export/interoperability ideas. | Current maintainer activity, content rights, compatibility and production support. |
| OATutor | Learner modelling/BKT concepts. | Maintenance, framework versions, evaluation reproducibility and subject fit. |
| Moodle AI Assistant | Course-aware RAG integration reference. | Alpha status, version compatibility, privacy, prompt injection, scaling and support. |
| LangGraph | Stateful workflows and approval checkpoints. | ULMS must engineer durable queues, idempotency, tenant context, retries and version migrations. |
| LlamaIndex / Haystack | Document ingestion and retrieval abstractions. | Feature overlap, corpus-specific quality, connector risk and operational complexity. Select one primary path per function. |
| Qdrant | Vector/hybrid retrieval and metadata filtering. | Filters are not authorization; prove tenant isolation, backup/restore and load performance. |
| Promptfoo | Repeatable evaluation and adversarial testing. | Quality depends on ULMS test corpora, metrics and expert review; not a replacement for penetration testing. |
| PaperQA2 | Citation-oriented research retrieval. | Validate citation entailment, completeness, source access, reproducibility and bias. |
| Certo | Standards-oriented credential implementation. | AGPL obligations, security review, issuer-key lifecycle and interoperability tests. |

Before adoption, inspect: maintainers and governance; last commit and release cadence; supported runtime; issues/PRs; CI and test coverage; security advisories; dependency tree and SBOM; authentication/authorization; tenant isolation; API and event contracts; migration/export; backup/restore; deployment model; accessibility; licence and notices; model/data rights; operational support and total cost.

## 6. Licence and intellectual-property assessment

- **MIT / Apache-2.0:** often easier to integrate into commercial products, but retain notices and satisfy licence conditions. Apache-2.0 includes express patent provisions; preserve NOTICE files where applicable.
- **GPL-2.0 / GPL-3.0:** copyleft obligations can apply to derivative or combined distributed works. Determine the actual integration and distribution model before reuse.
- **AGPL-3.0:** adds network-interaction source obligations for modified versions offered to users over a network. Treat as a material hosted-service risk pending counsel review.
- A top-level repository licence does not clear dependencies, fonts, icons, media, model weights, datasets, training content, trademarks, patents or API terms.
- Maintain an SBOM, licence/attribution register, source and model provenance, dependency vulnerability record and approval history.
- Do not ingest or redistribute course content, assessment banks, student work or third-party datasets without documented rights, lawful purpose and institutional approval.
- This is an engineering screening note, not legal advice. Obtain specialist IP counsel review before incorporating GPL/AGPL components into a commercial or hosted ULMS distribution.

## 7. Security and maintenance assessment

| Area | Mandatory ULMS baseline |
|---|---|
| Identity / tenancy | Server-derived institution and subject context; RBAC/ABAC; tenant-scoped API, documents, vectors, cache, files, logs and jobs. |
| Provider credentials | Secrets broker, scoped credentials, rotation, audit; never expose API keys to browser, prompt or logs. |
| RAG/document security | Trusted source registry, malware/content scanning, provenance, prompt-injection isolation, tenant-aware retrieval and citations. |
| Agent tools | Allowlist, least privilege, strict schemas, action budgets, idempotency, approvals for consequential actions. |
| Student protection | Transparency, privacy, accessible alternatives, age-appropriate safeguards where relevant, escalation and appeal. |
| Admissions/assessment | AI assists; authorized human/institutional process owns binding admissions, grades, progression and credential decisions. |
| Reliability | Timeouts, bounded retries, circuit breakers, queue isolation, dead-letter handling, provider fallback and graceful degradation. |
| Observability | Trace IDs, redacted logs, model/provider/version, per-tenant usage/cost, quality metrics and security audit. |
| Maintenance | Pinned dependencies, SBOM, vulnerability scanning, staging updates, supported-version policy, rollback and recovery drills. |

## 8. Mapping across the 15 AI products

| # | Product | Reuse / benchmark | ULMS-owned capability and decision |
|---|---|---|---|
| 1 | AI Intelligence Core | LangGraph; Qdrant; Promptfoo; OpenTelemetry; evaluate LiteLLM. | **BUILD** tenant/policy context, gateway, metering, audit, safety, provider contracts and governance. |
| 2 | AI Teacher and Classroom | Khanmigo pedagogy; OATutor learner model; Moodle AI Assistant reference. | **BUILD** course-grounded tutor, classroom UX, diagnostics, mastery and teacher controls. |
| 3 | AI Curriculum and Discovery Academy | Open edX Studio, Moodle course structures, CourseCode formats, UNESCO framework. | **BUILD** reusable authoring, competency mapping, content provenance and curriculum lifecycle. |
| 4 | AI Examination and Assessment | Moodle/Open edX assessment patterns; LTI; research QTI 3. | **BUILD** secure exam lifecycle, item bank, rubric, moderation, accommodations, audit and appeals. |
| 5 | AI Credentialing Integration | Open Badges 3.0, W3C VC, Certo evaluation. | **BUILD** ULMS authoritative issuer/verification; **REUSE** standards. |
| 6 | AI Admissions | Frappe Education workflow reference; ULMS SIS. | **BUILD** verified programme guidance, completeness, status and human decision workflow. |
| 7 | AI Programme Matching | Learner profile concepts; evaluate ESCO/O*NET and national data. | **BUILD** explainable matching based on real prerequisites, interests and career goals. |
| 8 | AI Essay Coach | Khanmigo writing practice; PaperQA2 research retrieval. | **BUILD** scaffolded writing, citation support and integrity; do not ghostwrite. |
| 9 | AI Career Intelligence | Coursera Coach; skills taxonomy candidates. | **BUILD** skills graph, pathway, portfolio, CV/interview and career services. |
| 10 | AI Student Support | ULMS service desk/SIS; agent workflows. | **BUILD** grounded case handling, permissions, escalation and service analytics. |
| 11 | AI Research Intelligence | PaperQA2; LlamaIndex/Haystack; OpenAlex/Semantic Scholar (audit later). | **ADAPT** literature retrieval; **BUILD** institutional research workflows and evidence controls. |
| 12 | Institutional Intelligence | RAG/analytics infrastructure. | **BUILD** governed semantic layer, metrics, forecasting and explainability. |
| 13 | AI Developer and Innovation Studio | Open WebUI internal reference; sandbox/model-serving candidates. | **BUILD** secure developer workspace, code sandbox, APIs, quotas and project governance. |
| 14 | Career and Employment Network | Open Badges/CLR and skills taxonomies. | **BUILD** verified learner profile, employer portal, internships/jobs and consent controls. |
| 15 | Offline and Mobile AI Learning | Kolibri and PWA/offline patterns. | **ADAPT** content distribution patterns; **BUILD** ULMS sync, conflict handling and offline-safe AI. |

## 9. Additional capability mapping

| Capability | Candidate research / standards | ULMS decision |
|---|---|---|
| Mastery / knowledge graph | OATutor BKT; ALEKS Knowledge Space Theory; graph technology candidates. | Build learner model; compare BKT/IRT/mastery models empirically. |
| Learning science engine | OECD ITS evidence and learning-science research. | Build pedagogy and measurement; do not equate chat activity with learning. |
| Accessibility | WCAG 2.2, UNICEF EdTech for Good. | Build accessible UI and assistive modes; test manually and automatically. |
| Multilingual / translation | NLLB and multilingual model candidates. | Evaluate language quality and rights; human-reviewed staged language rollout. |
| Voice / conversation | Whisper, Piper and speech provider candidates. | Build abstraction; optional, accessible and cost-aware voice. |
| Simulation / virtual labs | Discipline-specific open simulations (discovery backlog). | Build/adapt per discipline after licence and learning-value review. |
| Research integrity | PaperQA2 and provenance/similarity tools. | Build transparent process; AI detection alone must not establish misconduct. |
| Academic quality / accreditation | UNESCO competency frameworks and QA evidence workflows. | Build outcome mapping, evidence and audit trails. |
| Learning record / skills passport | Open Badges 3.0, Comprehensive Learner Record. | Reuse standards; build learner-controlled record. |
| Marketplace / guardian engagement | LTI and institutional role/consent model. | Build selectively; strict age, consent and policy boundaries. |
| Alumni intelligence / education economics | ULMS analytics and employment data. | Build governed analytics with purpose limitation and data minimisation. |

## 10. Proposed ULMS technology stack

This stack is a **proposal for comparative proof-of-concept**, not an approved dependency manifest.

| Layer | Proposed direction | Rationale |
|---|---|---|
| Frontend | Existing ULMS React/TypeScript/Vite/Tailwind + PWA. | Preserve approved product foundation. |
| API/domain | Existing NestJS/Fastify, versioned REST/OpenAPI and events. | ULMS remains system of record. |
| AI gateway | ULMS-owned provider-neutral gateway; evaluate LiteLLM as an adapter. | Central policy, routing, fallback, budgets, redaction and cost. |
| Agent workflows | LangGraph shortlist as primary candidate. | Durable, stateful, approval-aware workflows; compare with deterministic workflows. |
| RAG | Choose Haystack or LlamaIndex as primary after benchmark. | Avoid duplicate frameworks. |
| Vector retrieval | Qdrant candidate with metadata filtering. | Enforce authorization independently from vector filters. |
| Persistence | Existing MongoDB domain stores; add another datastore only with a documented ownership/consistency case. | Avoid unnecessary data duplication. |
| Queue/workers | Existing ULMS/MAC durable worker and queue foundation. | Persistent jobs, idempotency, replay and dead-letter handling. |
| Evaluation | Promptfoo plus ULMS unit/integration, adversarial and expert review. | Regression gates for quality and safety. |
| Observability | OpenTelemetry-compatible telemetry and tenant-aware cost metrics. | Provider-neutral monitoring. |
| Credentials | Open Badges 3.0 / W3C VC-compatible issuer and verification. | Portable credentials; ULMS retains authoritative record. |
| Offline | PWA, IndexedDB, Service Workers and tested sync; Kolibri patterns. | Low-connectivity learning. |
| Deployment | Containerized services and provider capability profiles. | Multi-provider deployment without false portability claims. |

**Selection rule:** run comparative spikes on representative ULMS course documents, policies, multilingual queries, learner tasks and expected concurrency. Score retrieval quality, answer correctness, latency, cost, tenant security, observability, developer experience, upgrade risk and recovery. Choose the smallest stack that meets the evidence threshold.

## 11. Architecture and integration diagrams

### 11.1 Logical architecture

```text
STUDENTS • LECTURERS • ADMINISTRATORS • UNIVERSITIES • EMPLOYERS
                         |
          ULMS Web / PWA / Mobile / Accessible UI
                         |
             ULMS DOMAIN PRODUCT EXPERIENCES
 AI Teacher | Curriculum | Exams | Admissions | Matching | Essay
 Career | Student Support | Research | Institutional Intelligence
                         |
         Versioned ULMS APIs • Events • OIDC/SSO • LTI
                         |
              ULMS AI INTELLIGENCE CORE
 Tenant & Policy Context | AI Gateway | Agent Workflows
 RAG/Knowledge | Learner Model | Safety/Human Approval
 Audit/Metering | Evaluation/Observability | Language/Voice
             /            |             \
     Model providers   Durable jobs   Approved knowledge
     cloud/local       and events     and vector retrieval
                         |
                ULMS SYSTEMS OF RECORD
 Identity | SIS | Courses | Grades | Admissions | Finance
 Credentials | Documents | Notifications | Analytics
```

### 11.2 Grounded tutor / RAG workflow

1. Authenticate user; derive institution, tenant, role, course and purpose on server.
2. Authorize the requested task and permitted data/tool scope.
3. Retrieve only approved and tenant-authorized sources; retain source/version metadata.
4. Generate a pedagogically appropriate response with citations and uncertainty handling.
5. Validate tool actions against allowlist, schema, scope, budget and idempotency; require human approval for consequential actions.
6. Persist permitted workflow state, audit event, usage and evaluation telemetry under retention policy.
7. Return response, offer correction/escalation; never silently update official academic records.

### 11.3 Integration rules

- Versioned APIs/events only; no cross-product direct database access.
- Server-derived tenant and subject context; no browser-trusted tenant claims.
- LTI 1.3 for compatible external learning-tool launch/integration.
- Open Badges 3.0/W3C VC compatibility for portable credentials; ULMS remains authoritative issuer record.
- Provider/model changes must not alter canonical ULMS domain data models.

## 12. African deployment and affordability assessment

| Context | Required design | Measure |
|---|---|---|
| Unreliable/expensive connectivity | Offline content, resumable transfers, text-first mode, compression, deferred sync and local caching. | Completion and recovery under throttled/zero connectivity. |
| Low-cost/shared devices | Lightweight responsive UI, low-memory mode, safe sign-out/session isolation. | Performance on entry-level Android and older desktops. |
| Power interruptions | Autosave, durable jobs, resumable uploads and recoverable sessions. | No data loss after abrupt interruption. |
| FX and inference cost | Model tiers, caching, token budgets, batch work and local models only where economical. | Cost per learner/month and per successful task. |
| Language diversity | English baseline, staged local languages, human-reviewed translation. | Comprehension and accuracy per language. |
| Limited IT capacity | Managed deployment profiles, automated backups, clear runbooks and support. | Deploy/restore/upgrade time. |
| Data protection / hosting region | Data map, purpose/legal basis, retention, processor terms and transfer review. | Privacy review and data inventory completeness. |
| Local relevance | Institution-approved curriculum, national qualification mapping and validated regional career data. | Educator/employer review and curriculum alignment. |

Global studies do not establish effectiveness or affordability in Uganda. Pilot with local institutions, learners, educators, device/connectivity profiles and real operating costs. Review applicable Ugandan data protection, education and institutional requirements before deployment.

## 13. Prioritised implementation roadmap

| Phase | Deliverables | Exit gate |
|---|---|---|
| 0 — Governance/discovery | Product requirements, source/rights inventory, data classification, architecture decisions, threat model, AI policy, evaluation protocol and cost baseline. | Institutional governance and architecture review. |
| 1 — Intelligence Core | Tenant-aware gateway, provider adapters, secrets, policy, audit, metering, observability, evaluation, ingestion and secure retrieval. | Cross-tenant negative tests, provider failover, cost and red-team gates. |
| 2 — AI Teacher / Copilot | Grounded tutor, Socratic modes, teacher planning, diagnostics, classroom controls and escalation. | Educator review and measured pilot outcomes. |
| 3 — Curriculum / Discovery Academy | Reusable authoring, competency map, 24-lesson AI Discovery Academy, assessments and progress. | Authoring/delivery, accessibility and content rights accepted. |
| 4 — Exams / Credentials | Item bank, exam lifecycle, moderation, integrity, gradebook integration and credential services. | No unauthorized grade/credential changes; audit and verification pass. |
| 5 — Admissions / Student services | Verified admissions guidance, programme match, essay coach, support and human handoff. | No autonomous binding decisions; source-grounding and escalation pass. |
| 6 — Research / Career / Institutional | Literature retrieval, research workflows, skills passport, employment matching and governed analytics. | Citation, privacy and institutional validation. |
| 7 — Offline / multilingual / scale | Offline sync, local cache, language expansion, regional model and multi-provider profiles. | Connectivity, recovery, cost and portability targets pass. |
| 8 — Production readiness | Security test, privacy review, DR, load tests, training, incident response and controlled rollout. | Staging sign-off and explicit production approval. |

Shared platform contracts should be built first, while independent product discovery and safe UI work proceed in parallel. Do not build disconnected AI applications with duplicate gateways, user stores, vector stores or policy logic.

## 14. Testing and production acceptance criteria

| Domain | Minimum acceptance evidence |
|---|---|
| Functional | Requirements, role UI, persistence, APIs, error handling and audit; no placeholder presented as complete. |
| Pedagogical | Expert-reviewed corpus, tutoring strategy tests, misconception cases, measured learning outcomes and educator review. |
| Retrieval | Citation precision/recall, freshness, provenance, tenant filters and malicious-document tests. |
| Tenant security | Negative tests across APIs, vectors, caches, files, exports, logs and background jobs. |
| Agent safety | Tool allowlist, least privilege, schema validation, budget, human approval, injection and exfiltration tests. |
| Assessment | Access control, randomization, accommodations, audit, moderation, appeals and official decision safeguards. |
| Reliability | Worker restart/replay, idempotency, queue redelivery, provider outage/fallback, backup restore and DR drills. |
| Performance/cost | Load by tenant/cohort, low-bandwidth/mobile performance, cost per active learner and task. |
| Accessibility | WCAG 2.2 AA target; keyboard, screen reader, captions, zoom, focus, charts and assistive alternatives. |
| Privacy/compliance | Data inventory, lawful purpose, retention/deletion, processor terms, transfer review and privacy impact review. |
| Operations | Runbooks, alerts, dashboards, ownership, SBOM, patching, rollback and recovery evidence. |
| Release governance | Exact-head CI, staging E2E, institutional acceptance, security sign-off, support readiness and explicit production approval. |

## 15. Sources and repository links

### Research, standards and product sources

- OECD Digital Education Outlook 2026: https://www.oecd.org/en/publications/oecd-digital-education-outlook-2026_062a7394-en.html
- World Bank EdTech meta-analysis (2026): https://thedocs.worldbank.org/en/doc/2fba81cd6cd60d2f54532fc7062395fb-0050062026/
- AI-driven ITS systematic review: https://www.nature.com/articles/s41539-025-00320-7
- LLMs in education systematic review: https://www.sciencedirect.com/science/article/pii/S2666920X25001699
- UNESCO AI competency framework — students: https://www.unesco.org/en/articles/ai-competency-framework-students
- UNESCO AI competency framework — teachers: https://www.unesco.org/en/articles/ai-competency-framework-teachers
- UNICEF EdTech for Good: https://www.unicef.org/digitaleducation/edtech-for-good
- 1EdTech LTI: https://www.1edtech.org/standards/lti
- 1EdTech Open Badges: https://www.1edtech.org/standards/open-badges
- W3C Verifiable Credentials Data Model 2.0: https://www.w3.org/TR/vc-data-model-2.0/
- WCAG 2.2: https://www.w3.org/TR/WCAG22/
- OWASP ASVS: https://asvs.owasp.org/
- NIST SP 800-207 Zero Trust: https://csrc.nist.gov/pubs/sp/800/207/final

### Repository catalogue

All 24 candidate repository links are listed in Section 4. Candidate projects are not approved dependencies. Verify exact source, licence, maintenance, security, release compatibility and operational requirements before adoption.

## 16. Governance and continuous research maintenance

1. Maintain a named technical owner, last-reviewed date, exact commit/tag, licence evidence, security status and disposition for each candidate.
2. Recheck repository status and advisories before adoption and at least quarterly for approved dependencies.
3. Store ADRs, SBOM, threat models, evaluation results, model/data provenance and legal review alongside this register.
4. Keep **Research candidate**, **Prototype approved**, **Production approved** and **Retired** as distinct states.
5. Reopen discovery for assessment/proctoring, labour-market data, multilingual models, speech, research APIs, sandboxing, credential wallets, observability and durable workflow engines.
6. Update this register whenever a product, licence, standard, provider, model or repository status materially changes.
7. A successful CI workflow proves only the exact commit and checks run; it does not prove product completeness, institutional acceptance or production readiness.

## 17. Initial disposition summary

- **Reuse standards:** LTI 1.3, Open Badges 3.0, W3C Verifiable Credentials; add QTI, Edu-API, CASE and Caliper adapters through the broader ULMS standards programme where applicable.
- **Reuse evaluation/observability foundations:** Promptfoo and OpenTelemetry-compatible telemetry, subject to version and security review.
- **Adapt candidates:** LangGraph, one of Haystack/LlamaIndex, Qdrant, OATutor learner-model concepts, Kolibri offline patterns, Moodle/Open edX extension and interoperability patterns, PaperQA2 research retrieval.
- **Avoid as new production dependency:** Flowise while repository is archived; treat alpha Moodle AI Assistant as reference only until it passes full review.
- **Build original ULMS capability:** AI gateway policy and tenant layer, product workflows, institutional knowledge and records integration, learner experience/model, academic decision safeguards, credential authority, student services, cost controls, multilingual/offline UX and institutional intelligence.
- **Final strategic rule:** one shared ULMS Intelligence Core; many coordinated products; one institution-owned system of record and governance model.

---

**Research status:** First-stage global technology and repository register. This document does not claim every worldwide candidate has been discovered, that any external repository has passed a full audit, or that ULMS AI capabilities have been implemented or production accepted.
