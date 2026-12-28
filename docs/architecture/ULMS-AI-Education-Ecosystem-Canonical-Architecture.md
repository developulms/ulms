# ULMS AI Education Ecosystem — Canonical Architecture and Implementation Blueprint

- **Status:** Confirmed target architecture and naming baseline; implementation remains subject to capability-specific acceptance.
- **Owner platform:** ULMS — University Learning Management System.
- **Ecosystem name:** ULMS AI Education Ecosystem.
- **Positioning:** One Connected University AI Ecosystem.
- **Scale model:** Multi-institution · Multi-tenant · Multi-campus.
- **Related decision:** [ADR-AI-001 — Shared Intelligence Core First](decisions/ADR-AI-001-shared-intelligence-core-first.md).
- **Research:** [Global Technology and GitHub Repository Research Master Register](../research/ULMS-AI-Education-Ecosystem-Global-Technology-GitHub-Research-Master-Register-2026-12-28.md).

## 1. Identity and scope

**ULMS** is and remains the original name of the **University Learning Management System**. The ULMS AI Education Ecosystem is an integrated AI extension of the ULMS institutional platform. It does not rename ULMS, replace its identity, or become a separate ODEI-branded system.

**ULMS AI Lecturer** is the named AI teaching product within the AI Teacher & Classroom domain. It is not a synonym for the entire ecosystem.

The ecosystem combines ten principal user-facing product domains, shared intelligence services, governed service execution, the authoritative ULMS institutional platform and multiple delivery channels. The wider 15-product planning portfolio is a deeper product catalogue mapped into these domains and shared layers, not fifteen disconnected applications.

## 2. Canonical five-layer architecture

### Layer 1 — Education product layer

1. AI Teacher & Classroom — product name: **ULMS AI Lecturer**.
2. AI Curriculum & Discovery.
3. AI Exams & Assessment.
4. AI Admissions.
5. Programme Matching.
6. Essay Coach.
7. Career Intelligence.
8. Student Support.
9. Research Intelligence.
10. Institutional Intelligence.

Products are cohesive experiences and domain workflows. They reuse shared identity, orchestration, knowledge, learner intelligence, safety, analytics, credentials and service contracts. They do not maintain duplicate student identities, course records, grades, admissions decisions or credential authorities.

### Layer 2 — Shared ULMS Intelligence Core

- **AI Orchestration Engine:** durable workflow and agent coordination, state, routing, retries, idempotency, handoffs and human approval.
- **Knowledge & RAG Infrastructure:** approved source registry, ingestion, parsing, chunking, embeddings, hybrid retrieval, authorization filters, citation/provenance, freshness and source lifecycle.
- **Learner Intelligence:** diagnostic evidence, competencies, prerequisites, mastery estimates, misconception signals, progress and explainable recommendations.
- **Identity, Access & Consent:** integration with canonical ULMS identity; server-derived tenant, institution, campus, role, purpose and scopes; consent and privacy preferences.
- **Credentialing OS:** credential lifecycle, policy, evidence, issuance, revocation, portability and public verification; ULMS remains authoritative issuer record.
- **AI Safety & Governance:** model risk tiers, prompt-injection isolation, data-loss prevention, approved tools, retention, redress, human oversight and policy enforcement.
- **Analytics & Evaluation:** learning effectiveness, model/retrieval quality, safety tests, observability, latency, reliability, cost and outcome measurement.
- **Model Gateway & Metering:** provider/model registry, routing, fallback, quotas, redaction, secrets, budgets and per-tenant/product/model usage accounting.

### Layer 3 — Universal Service Execution Fabric

**APIs · Agents · MCP · Connectors · Payments · Notifications · Events · Integrations**

The Fabric is the controlled execution and interoperability boundary for internal and external services. It provides versioned API contracts, tool registration, service identities, connector/provider adapters, event delivery, retries, idempotency, approval gates, quotas, audit and health reporting.

It does not confer authority merely because a tool is reachable. Every invocation is authorized against the requesting user, tenant, purpose, agent identity, resource and action. External providers receive only the minimum scoped data required. Payment, notification, storage, identity, hosting and education integrations use explicit contracts and verified webhooks/events.

### Layer 4 — ULMS institutional platform

**MongoDB · Identity · SIS · Academic Records · Finance · Courses · Storage · MAC · Workers · Audit**

ULMS remains the system of record for institutional and academic operations. MongoDB remains the primary database. Domain services own their records and expose versioned APIs/events; other products and AI agents do not access collections directly.

MAC governs privileged platform configuration, tenant and provider administration, security policy and deployment orchestration. Workers execute durable, observable and recoverable jobs. Audit records capture actor, service identity, tenant, purpose, action, approval, result and correlation context under defined retention rules.

Vector indexes, caches, search services and analytics projections are derived systems. They must retain source references, tenant boundaries, deletion/rebuild behavior and freshness controls; they do not become competing authoritative stores.

### Layer 5 — Delivery channels

**Web · PWA · Mobile · Voice · Messaging · Institutional Dashboards · Offline Learning**

Channels provide accessible, responsive, low-bandwidth and role-appropriate experiences. Offline capability uses explicit local data minimization, encryption where appropriate, durable synchronization, conflict handling, revocation behavior and clear stale-data status. A channel never bypasses server-side authorization when online or during synchronization.

## 3. Cross-layer request and workflow lifecycle

1. User accesses a product through a delivery channel.
2. ULMS identity authenticates the user; the server derives institution, tenant, campus, role, purpose and permitted scope.
3. Product service validates request and invokes Intelligence Core capabilities.
4. Orchestrator chooses a governed workflow and model/provider through the gateway.
5. Knowledge service retrieves only approved, authorized, current source material and preserves citations and provenance.
6. Tool requests pass through the Universal Service Execution Fabric with schema validation, allowlists, least privilege, quotas, idempotency and approval requirements.
7. Authoritative domain changes occur only through ULMS domain services.
8. Audit, usage, cost, evaluation and operational telemetry are recorded with appropriate minimization and retention.
9. Result is delivered through the channel with citations, uncertainty, escalation and sync status as applicable.

## 4. Product capability requirements

### 4.1 ULMS AI Lecturer & Classroom

- Conversational tutor and Socratic teaching modes; voice support where available.
- Initial diagnostic assessment, prior-knowledge checks and comprehension checks.
- Identify knowledge gaps, misconceptions and prerequisite dependencies.
- Adapt explanations, examples, difficulty, practice and re-teaching.
- Generate practice questions, quizzes and formative feedback from approved course content.
- Educator lesson planning, classroom preparation, learning activity and resource assistance.
- Learner mastery/progress insights and teacher-visible analytics governed by role and policy.
- Approved institutional/course knowledge grounding, source citations, uncertainty and escalation.
- Accessibility, language, learner safety, age-appropriate settings and teacher controls.
- No silent modification of grades, attendance, progression or official academic records.

### 4.2 AI Curriculum & Discovery

- Reusable curriculum/course authoring, versioning, review, publication and retirement.
- Competency and learning-outcome mapping, prerequisite structure and assessment alignment.
- AI Discovery Academy seed course: 24 lessons in six modules:
  1. Understanding AI (lessons 1–4).
  2. Generative AI and intelligent tools (5–8).
  3. AI in education and research (9–12).
  4. AI development and technology (13–16).
  5. AI, business and society (17–20).
  6. Practical AI innovation (21–24).
- Each lesson: objectives, video/interactive material, AI explanation, readings, demonstrations, exercises, knowledge checks, assessment, feedback and progress/completion tracking.
- Course authoring engine must support additional subjects, institutions and curricula; do not hard-code only the 24-lesson course.

### 4.3 AI Exams & Assessment

Question bank and item lifecycle; randomization; MCQ, short answer, practical and capstone assessment; accommodations; integrity and review; human moderation; appeals; attempt/result states; gradebook integration; audit; controlled release. Automated marking must be evaluated by item type and accepted under institutional policy. Official marks remain subject to authorized academic workflows.

### 4.4 AI Admissions

24/7 enquiry and guidance using approved programme and entry requirement sources; document checklist/completeness assistance; application status and notification; human admissions officer escalation. The system must not fabricate requirements, rank applicants without approved policy or make binding decisions autonomously.

### 4.5 Programme Matching

Explainable programme and pathway recommendations using qualifications, verified entry criteria, interests, skills, goals and learning preferences. Show evidence, gaps, alternatives and bridging routes. Recommendations do not override formal admissions review.

### 4.6 Essay Coach

Topic interpretation, planning, research guidance, thesis, outline, argument development, grammar, citation support and formative feedback. It must develop student capability and disclose AI assistance; it must not facilitate undisclosed ghostwriting or fabricated citations.

### 4.7 Career Intelligence

Interests and skills profile, gap analysis, career pathways, courses/certifications, CV and interview support, internships, employment and entrepreneurship guidance. Labour-market data must be sourced, dated and regionally validated.

### 4.8 Student Support

Role-aware assistance for timetable, calendar, exams, attendance, progress, records, fee/payment information, notices and referrals. Sensitive matters require privacy-aware handling and human escalation.

### 4.9 Research Intelligence

Literature discovery, evidence synthesis, research question and methodology support, data-analysis workflows and citation/provenance. Clearly distinguish sourced findings, generated interpretation and uncertainty.

### 4.10 Institutional Intelligence

Governed metrics, operational reporting, trend analysis and forecasting. Enforce metric definitions, data lineage, minimum cohort thresholds, role visibility and privacy.

## 5. Specialist agent catalogue

The following are logical specialist roles coordinated by the Education Intelligence Orchestrator, not independent privileged applications:

- AI Teacher Agent.
- Assessment Agent.
- Learning Analytics Agent.
- Re-teaching Agent.
- Curriculum Agent.
- Admissions Agent.
- Programme Matching Agent.
- Essay Coach Agent.
- Career Agent.
- Student Support Agent.
- Institutional Intelligence Agent.

Each agent must have a scoped service identity, explicit purpose, tool allowlist, minimum data access, tenant/subject binding, input/output schema, budget, timeout, retry and idempotency policy, audit trail, evaluation suite and escalation path. Agent outputs are untrusted until validated. Consequential actions require institutional authorization and human approval.

## 6. Canonical learner journey

Registration/admissions → programme matching and authorized admission → curriculum/course assignment → lessons and ULMS AI Lecturer tutoring → assessment → learning analytics and gap identification → adaptive re-teaching → authorized completion decision → credential issuance and verification → career and further-learning recommendations.

Every transition is a durable, versioned and auditable workflow. A conversation alone cannot prove enrolment, mastery, exam pass, graduation or credential eligibility.

## 7. Data architecture and MongoDB policy

Initial logical entities include institutions, campuses, users, students, teachers, programmes, admissions, applications, courses, modules, lessons, learning materials, AI tutor sessions, student learning profiles, assessments, question banks, examination attempts, certificates, career profiles, career recommendations, essay submissions, notifications and audit logs.

This list is a domain discovery inventory, not a one-collection-per-noun instruction. Design must define bounded contexts, canonical ownership, tenant partitioning, references, state machines, indexes, schema validation, migrations, encryption, retention/deletion, audit and event semantics. Reuse existing ULMS identity, SIS, course, finance, grade and credential records. MongoDB is the primary database. Vector search and caches are derived indexes/projections with source references and deterministic rebuild/deletion procedures.

## 8. Identity, tenancy and governance

- Institution, tenant and campus boundaries are explicit and enforced server-side.
- RBAC and ABAC apply to user, service, agent, connector, retrieval, files, exports, analytics and background jobs.
- No caller-supplied tenant identifier is trusted without server verification.
- Consent, purpose limitation, data minimization, retention, correction, deletion and audit are designed into workflows.
- Secrets remain server-side, scoped, rotated and never exposed to models or browsers.
- Prompt injection and malicious documents are treated as untrusted input; retrieved content cannot redefine system policy or tool permissions.
- AI suggestions are distinguished from institutional decisions; consequential actions require human review, appeal and audit.
- Privacy, safeguarding, accessibility and applicable Ugandan and other jurisdictional requirements require formal review before deployment.

## 9. Technology alignment

Retain the established ULMS foundation: React, TypeScript, Vite and Tailwind; Node.js/TypeScript with NestJS/Fastify; MongoDB-native persistence; tenant-scoped repositories; versioned APIs/events; durable workers; MAC/MAD; PWA, IndexedDB and Service Workers.

Python services may be introduced selectively for model/ML workloads where measured performance and maintainability justify them. Keep provider/model neutrality. Evaluate orchestration, RAG, vector retrieval, evaluation and observability candidates through representative proof-of-concepts, exact-version and licence/security review. Compare MongoDB Atlas Vector Search with Qdrant before a vector-store decision. Do not add PostgreSQL as a parallel primary database. Do not replace existing ULMS frontend/backend foundations with Next.js/FastAPI without an explicit ADR and migration case.

Identity and credential services integrate with ULMS canonical authority; do not establish competing ODEI ID or ODEI Credentialing OS. Payment concepts from reference proposals must be evaluated through ULMS finance/payment contracts, reconciliation, security, settlement and audit. MAC owns provider capability discovery, credential brokerage, deployment topology, monitoring, approvals, rollback and recovery.

## 10. Africa-first and offline design

Priorities: African curriculum relevance; progressive local-language support with human review; low-bandwidth text-first experiences; offline learning and resumable sync; entry-level Android and shared-device support; power-loss recovery; affordable model routing; local institutional and labour-market validation; privacy and data-sovereignty review; accessible interfaces.

Measure completion and learning gains by connectivity/device/language group, sync conflict and data-loss rates, response quality, educator workload and total cost per learner. Do not assume global research proves local efficacy or affordability.

## 11. Proposed pilot concept — not yet approved

The supplied ODEI/OIPTECH proposal describes an **OIPTECH Digital Skills and Innovation Academy** in Masaka, a 30-day programme and a 300+ learner target. Retain this solely as a candidate pilot concept; the ODEI/OIPTECH brand is not adopted for ULMS. No institution, sponsor, cohort, date, partner or deployment is confirmed by this document.

Before execution, verify sponsor and institutional authority, learner recruitment and consent, curriculum, instructors, devices/connectivity, safeguarding, assessments, credential authority, data-controller/processor roles, budget, support and measurable outcomes. Evaluate learning gains, completion, equity, reliability, educator workload, safety and cost per learner.

## 12. Commercial hypotheses

Potential models for validation: individual/institution subscriptions, enterprise and white-label licensing, paid course enrolment, credential fees, usage-metered ULMS AI Lecturer, implementation/setup services, API usage and corporate training. A free AI literacy course may support access. No price, forecast or commercial commitment is approved. Validate willingness to pay, procurement, payment access, support burden, inference costs and affordability.

## 13. Delivery roadmap and parallelism

1. Confirm requirements, canonical identity, ownership, tenancy, threat model, governance and shared contracts.
2. Establish and test Intelligence Core, gateway, identity/policy context, knowledge/RAG, orchestration, metering, evaluation and audit.
3. Deliver ULMS AI Lecturer & Classroom as first teaching vertical.
4. Deliver reusable curriculum authoring and AI Discovery Academy.
5. Deliver exams, assessment and credentialing.
6. Deliver admissions, matching, essay coaching and student support.
7. Deliver research, career and institutional intelligence.
8. Expand mobile, voice, multilingual, offline and regional deployment.
9. Run controlled institutional pilots and complete staging/security/privacy/DR/accessibility/cost acceptance.
10. Obtain explicit production approval.

Product research, requirements, content design, UX, tests and independent module work can proceed in parallel once shared contracts are established. No parallel workstream may create duplicate identity, policy, model gateway, authoritative data or audit.

## 14. Production acceptance checklist

A product is not complete until evidence covers:
- Approved requirements, traceability and role-based UI.
- Functional APIs, domain persistence, migrations and indexes.
- Tenant isolation and negative tests across APIs, retrieval/vectors, caches, files, exports, logs, queues and workers.
- Authentication, authorization, consent, secrets and least privilege.
- Prompt injection, malicious documents, data exfiltration and tool abuse tests.
- Pedagogical quality, source/citation accuracy, accessibility and local-language evaluation.
- Agent durability, replay, idempotency, provider failure/fallback and human approval.
- Integration contracts, webhook verification and audit.
- Performance, cost attribution, low-bandwidth/offline behavior and recovery.
- Documentation, operator runbooks, monitoring, backup/restore, DR and rollback.
- Exact-head CI, staging end-to-end workflows and institutional acceptance.
- Explicit production authorization.

## 15. Naming exclusions and proposal provenance

ODEI ACADEMY, ODEI ID, ODEI Credentialing OS and OIPTECH are labels found in reference proposal material. They are not approved ULMS brand or product names. Useful concepts are mapped into ULMS as appropriate; do not carry over a competing identity, duplicate service or unverified deployment claim.

## 16. Status and change control

This is the canonical target architecture and documentation baseline. It does not assert that the five layers, products, agents, integrations, pilot or production deployment are implemented. Specific technology choices remain subject to ADR, proof-of-concept, legal/licence, security and operations review. Update this blueprint, the research register and ADR together when a material architecture decision changes.
