# ADR-AI-001: Establish the Shared ULMS Intelligence Core Before AI Products

- **Status:** Accepted strategic direction
- **Date:** 2026-12-28
- **Scope:** ULMS AI Education Ecosystem
- **Related research:** [Global Technology and GitHub Repository Research Master Register](../../research/ULMS-AI-Education-Ecosystem-Global-Technology-GitHub-Research-Master-Register-2026-12-28.md)

## Context

The ULMS AI Education Ecosystem is intended to deliver a coordinated portfolio of 15 AI products and additional capabilities across teaching, curriculum, assessment, admissions, student services, research, careers, institutional intelligence, developer innovation and offline/mobile learning.

Building these as 15 disconnected applications would duplicate model-provider integrations, identity and tenant policy, retrieval systems, agent orchestration, data governance, evaluation, audit, monitoring and cost controls. It would also create inconsistent student experiences, fragmented institutional knowledge and avoidable operational and security risks.

ULMS already has an approved platform direction: React/TypeScript/Vite/Tailwind, NestJS/Fastify, MongoDB-native persistence, tenant-aware authorization, MAC/MAD governance, versioned APIs/events, provider adapters, durable workers and PWA/offline foundations.

## Decision

**Do not begin by building 15 disconnected AI applications. Establish the shared intelligence infrastructure first, then build the products on top of it using the best verified global technologies.**

The ultimate objective is an original ULMS AI Education Ecosystem that combines strengths of international education platforms while delivering a unified, institution-owned university intelligence system.

The shared ULMS Intelligence Core shall provide:

1. Provider-neutral AI gateway, model registry, routing, fallback, quotas, redaction and tenant-level cost metering.
2. Server-derived identity, institution/tenant, role, course, purpose and policy context.
3. Durable agent/workflow orchestration with tool allowlists, scoped service identities, idempotency, retries, audit and human approvals.
4. Approved knowledge-source registry, secure ingestion, retrieval, citations, provenance and freshness.
5. Learner intelligence services for diagnostics, competencies, prerequisites, mastery and explainable recommendations.
6. AI safety, privacy, data governance, prompt-injection isolation, retention, appeals and human escalation.
7. Evaluation, red-team tests, quality metrics, observability and provider/model version traceability.
8. Shared multilingual, voice and offline/mobile capabilities behind product-neutral contracts.
9. Versioned integration APIs/events and standards adapters.

The 15 AI products will be domain experiences and workflows on top of these shared services, not separate stacks with duplicate identity, model gateway, retrieval, vector stores or policy engines.

## ULMS authority and safety boundaries

- ULMS remains the authoritative system of record for institutional identity, student records, courses, grades, admissions, finance, credentials and other official university data.
- AI services access domain data only through authorized, versioned ULMS APIs/events. No AI service, external model provider or third-party agent receives direct database access.
- Tenant and subject context are derived and verified server-side. Caller-supplied tenant IDs are not trusted.
- AI output is advisory unless accepted through an authorized institutional workflow. AI must not silently change official grades, admissions decisions, progression, fees, student records or credential status.
- Consequential actions require least privilege, policy checks, audit and human approval as appropriate.
- Vector filters, prompt instructions and model-provider assurances are not substitutes for ULMS authorization and security controls.

## Technology selection policy

The research register identifies candidates such as LangGraph, Haystack, LlamaIndex, Qdrant, Promptfoo, OATutor, Kolibri, Moodle/Open edX patterns, PaperQA2 and Open Badges/W3C VC standards.

No candidate is approved for production solely because it appears in the register. Select a small stack through comparative proof-of-concept and exact-version review. Assess:

- Functional and pedagogical quality on representative ULMS workloads.
- Licence, intellectual-property and content/model rights.
- Maintainer activity, release cadence, support and security advisories.
- Tenant isolation, authentication, authorization and data handling.
- API/event compatibility and integration/upgrade cost.
- Performance, resilience, backup/restore and provider portability.
- Accessibility, multilingual quality, offline capability and total cost of ownership.

Prefer standards and well-maintained components where they reduce risk. Adapt proven technologies where they fit. Build original ULMS capabilities where institutional control, integration or product requirements demand it. Avoid archived, abandoned or insufficiently audited projects as production dependencies.

## Delivery sequence

1. Research, requirements, data classification, threat model, AI policy and architecture decisions.
2. Shared Intelligence Core foundations and evaluation/security harness.
3. AI Teacher and Teacher Copilot as the first product vertical, using real ULMS course/identity/tenant contracts.
4. Reusable curriculum authoring and AI Discovery Academy.
5. Examination/assessment and credentialing integration.
6. Admissions, programme matching, essay coaching and student support.
7. Research, career/employment and institutional intelligence.
8. Offline/mobile, multilingual expansion, regional deployment profiles and scale.
9. Staging verification, institutional acceptance, security/privacy/DR gates and explicit production approval.

Independent product discovery, UX design and safe domain-specific work may proceed in parallel once shared contracts are defined. No product may create a parallel source of truth or bypass shared security and governance.

## Consequences

### Positive

- Consistent identity, permissions, governance, audit and learner experience.
- Lower duplication and better cost control across products.
- Provider/model substitution without rewriting each product.
- Reusable retrieval, evaluation, safety and learner intelligence.
- Better institutional ownership, data sovereignty and integration with ULMS records.
- More coherent low-bandwidth, multilingual and offline support.

### Trade-offs and risks

- Shared infrastructure requires disciplined architecture and up-front engineering.
- A failure in a shared service can affect multiple products; resilience and graceful degradation are mandatory.
- Common services can become bottlenecks or a distributed monolith if contracts and ownership are weak.
- A single orchestration or retrieval framework must not be selected without measured fit.
- Local learning effectiveness, affordability and language performance require African institutional pilots.

## Acceptance criteria for this decision

- A documented architecture and threat model exists for the Intelligence Core.
- Tenant isolation is tested across APIs, retrieval, vectors, files, caches, logs and background workers.
- Model/provider credentials are server-side, scoped and rotated.
- Workflows are durable, idempotent, observable and recoverable.
- Evaluation and red-team suites run in CI for relevant AI changes.
- Every product uses shared contracts and does not duplicate authoritative records.
- Consequential institutional actions have explicit approval and audit.
- Provider/model fallback, cost attribution and data-retention controls are demonstrated.
- Production status is not claimed until staging end-to-end, security, privacy, operations, backup/restore and institutional acceptance gates pass.

## Rejected alternatives

- **15 independent AI applications:** rejected due to duplicated infrastructure, inconsistent governance and fragmented institutional data.
- **One external AI vendor as the platform:** rejected due to lock-in, data governance and provider resilience risks.
- **Wholesale adoption of a single external LMS/AI suite:** rejected absent a separate architecture decision and migration/ownership case.
- **Autonomous AI authority over official university decisions:** rejected; ULMS institutional policies and authorized humans retain decision authority.

## Review triggers

Revisit this ADR if the ULMS platform foundation changes materially, new standards alter integration requirements, a selected component becomes unmaintained or insecure, institutional governance changes, or measured African pilot evidence contradicts current design assumptions.


## Canonical five-layer architecture and product naming

This ADR is subordinate to the user's confirmed product identity and five-layer reference architecture:
- **ULMS** remains the original University Learning Management System and institutional platform identity.
- **ULMS AI Education Ecosystem** is the overall multi-institution, multi-tenant, multi-campus AI ecosystem, positioned as **“One Connected University AI Ecosystem.”**
- **ULMS AI Lecturer** is the named AI teaching product within **AI Teacher & Classroom**; it is not the name of the overall ecosystem.
- ODEI and OIPTECH terminology from reference proposals is not adopted as ULMS platform or product naming.

The canonical five layers are:
1. Education product layer: AI Teacher & Classroom (ULMS AI Lecturer), AI Curriculum & Discovery, AI Exams & Assessment, AI Admissions, Programme Matching, Essay Coach, Career Intelligence, Student Support, Research Intelligence and Institutional Intelligence.
2. Shared ULMS Intelligence Core: AI Orchestration Engine, Knowledge & RAG Infrastructure, Learner Intelligence, Identity/Access/Consent, Credentialing OS, AI Safety & Governance, Analytics & Evaluation, Model Gateway & Metering.
3. Universal Service Execution Fabric: APIs, Agents, MCP, Connectors, Payments, Notifications, Events and Integrations.
4. ULMS institutional platform: MongoDB, Identity, SIS, Academic Records, Finance, Courses, Storage, MAC, Workers and Audit.
5. Delivery channels: Web, PWA, Mobile, Voice, Messaging, Institutional Dashboards and Offline Learning.

These layers are one connected system. The broader 15-product catalogue is retained as a detailed product-planning portfolio and mapped into the ten principal product domains; it must not be interpreted as fifteen independent applications or fifteen separate infrastructure stacks. MongoDB remains the primary database. The Universal Service Execution Fabric mediates integrations and actions; it does not bypass ULMS domain authorization or create a second system of record.

The canonical architecture blueprint is [ULMS AI Education Ecosystem — Canonical Architecture and Implementation Blueprint](../ULMS-AI-Education-Ecosystem-Canonical-Architecture.md). The research register contains the expanded product, data, agent, learner journey, Africa-first, pilot, business-model and acceptance mapping.
