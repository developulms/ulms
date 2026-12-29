# ULMS — University Learning Management System

ULMS is an autonomous, seamlessly extensible, multi-tenant, multi-dimensional university platform. Its approved product direction is a clean, professional, responsive web/PWA experience built from modular, multi-card and multi-tabbed interfaces, with dedicated interfaces for specialised operations.

## Approved technology foundations

- **Application:** React, TypeScript, Vite, Tailwind CSS, responsive web and PWA.
- **Backend:** Node.js, TypeScript, NestJS with Fastify adapter, modular domains, REST/OpenAPI, WebSockets and background workers.
- **Data:** MongoDB-native persistence, production replica sets, tenant-scoped collections, transactional workflows, controlled indexes, versioned migrations and transactional outbox.
- **Security:** RBAC, ABAC, tenant isolation, MFA, privileged-access controls, audit and secret management.
- **Integrations:** provider adapters, webhooks, durable events, payment and hosting orchestration, developer APIs and SDKs.
- **Offline/device:** IndexedDB, Service Workers, durable synchronization and ULMS Device SDK.

## Platform governance

- **MAC — Master Admin Console:** privileged platform control/configuration for tenants, platform configuration, security policies, integrations, infrastructure and ecosystem governance.
- **MAD — Master Admin Dashboard:** operational visibility into platform health, tenant activity, service performance, resource utilization, financial metrics and alerts.

MAC and MAD share platform services, authorization policies, audit infrastructure and common foundations. MAC-managed demo data must be synthetic, isolated and non-production. Production must never be automatically seeded with demo data.

## Repository structure

- `apps/` — user-facing applications and specialised operational interfaces.
- `services/` — backend services and workers.
- `packages/` — shared contracts, SDKs, UI and platform libraries.
- `infra/` — infrastructure and deployment definitions.
- `tooling/` — developer and repository automation.
- `tests/` — cross-workspace and end-to-end tests.
- `docs/` — architecture, governance, module specifications, roadmap and operations.

## Current implementation status

- **Frontend:** React, TypeScript, Vite and Tailwind application foundation with workspace routing, role navigation, responsive domain/role workspaces, the 91-module explorer, accessibility and contract tests, plus MAC/MAD and device/PWA-related interface foundations. This is a substantial frontend foundation, not a claim that all 91 modules have complete, live operational screens.
- **Backend:** NestJS/Fastify API foundation with OpenAPI, tenant-aware request context, academic calendar/term lifecycle, organization hierarchy, curriculum/course catalogue/offering, admissions/enrollment, assessment/gradebook and results slices. Learning attendance and discussion capabilities include policy/workspace foundations; LRN-002 content metadata lifecycle, OFF-004 conflict decisions and MAD-005 aggregate financial metric policy now have additional partial foundations; complete lifecycle integration remains outstanding.
- **Identity and security:** immutable authenticated-principal and tenant-context boundaries, tenant-scoped MongoDB repository access, RBAC and ABAC foundations, OIDC credential resolution/token revocation, privileged grants/step-up and platform audit components. Production identity-provider rollout, complete route coverage and full operational policy provisioning remain acceptance gates.
- **MongoDB-native data platform:** connection lifecycle, tenant-scoped collection boundary, versioned migration runner (the current canonical catalogue references migrations through 0060; verify the migration directory before publishing an exact count), replica-set transaction wrapper and transactional outbox/dispatcher. CI includes replica-set commit/rollback tests; production topology, failover, backup/restore and disaster-recovery evidence remain outstanding.
- **Academic and learning:** academic calendars and terms, hierarchy, curriculum/catalogue/offering, admissions/enrollment, assessment/gradebook, moderation/result snapshots and release foundations; learning assignments/submissions, attendance recording/correction policy and discussion/moderation workflow foundations. ACA-007 adds advisory GPA/credit/term progression evaluation with human-review safeguards. These are partial slices, not complete end-to-end modules.
- **Finance:** FIN-007 adds deterministic read-only reconciliation matching with split-settlement handling, per-currency totals and explicit exceptions. FIN-005 adds scholarship/waiver proposal metadata and separate approval evidence. Fee/ledger/payment ingestion, batch persistence, authoritative eligibility, maker-checker approval, ledger posting and reporting remain incomplete.
- **MAC/MAD:** platform administration grants, privileged controls, audit and demo-data inventory/approval foundations; MAD tenant activity/onboarding visibility and health overview slices. Full tenant/configuration/security/integration governance and full operational health/resource/finance/alert coverage remain outstanding.
- **Communications and people:** tenant notification/inbox and communication-preference foundations, with announcement and student/staff profile work continuing in separate API/frontend delivery branches.
- **Integrations and developer ecosystem:** durable event/outbox foundation, worker/agent/tool/approval components and DEV-001 versioned API contract metadata. Runtime gateway authorization, credential quotas, OpenAPI publication, provider adapters, verified webhook delivery, payment/hosting orchestration, SDKs and extension lifecycle still need end-to-end implementation.
- **Analytics:** ANA-002 governed metric definitions now specify source references, bounded query windows, safe dimension allowlists, visibility rules and minimum cohort suppression; query execution, lineage and dashboard integration remain outstanding.
- **Offline, devices and operations:** PWA/device interface and local-persistence/synchronization foundations exist in the repository and active workstreams. Durable tenant-partitioned replay, conflict resolution, device registration, production observability, backup/restore and disaster recovery are not yet fully accepted.
- **Canonical 91-module programme (2026-12-25):** primary mainline contains 91 unique atomic modules, all labelled In Progress; 0 Planned, 0 fully implemented and verified, and 0 production accepted. In Progress means partial or active delivery, not completion. Recent merged partial increments include LRN-007 attendance sessions and correction ledger (PRs #1158/#1159), tenant-membership claim hardening (companion #367 / primary #1085), COM-005 preference enforcement (companion #369 / primary #1088), and ANA-002 metric input hardening (primary #1090). Recent primary draft increments #1144 (LIB-004), #1145 (ACA-006) and #1147 (PPL-005) have five observed exact-head workflows passing each but remain unmerged. PR #1143 (OFF-004) has four observed exact-head workflows passing and remains stacked/draft; no API-container run was present in the returned run set. PR #1146 (ANA-003) has five observed exact-head workflows passing after corrective validation rejects proxied report-column arrays and aligns tests with fail-closed proxy rejection; it remains draft and ANA-003 remains In Progress. No module is promoted to complete. The [canonical module catalog](docs/modules/catalog.md) remains authoritative; see the [latest global ecosystem research and implementation audit (2026-12-25)](docs/research/ULMS-global-ecosystem-research-and-implementation-audit-2026-12-25.md) for the complete research crosswalk and acceptance gaps.
- **Quality gates:** frozen-lockfile install, frontend typecheck/build/tests, API tests, CodeQL, dependency review, API container build and repository governance run in GitHub Actions. A green workflow verifies its commit and covered tests; it does not certify every module or production readiness.

See [roadmap](docs/roadmap/README.md), [module register](docs/modules/README.md) and [workspace bootstrap status](docs/engineering/workspace-bootstrap.md).

## Whole-ecosystem frontend engineering programme

The parallel delivery contract for all 91 atomic modules across 16 workstreams is documented in [ULMS Whole-Ecosystem Frontend Engineering Programme](docs/frontend/ULMS-WHOLE-ECOSYSTEM-FRONTEND-ENGINEERING-PROGRAMME.md). It defines the frontend completion contract, shared experience architecture, MAC/MAD boundaries, AI integration, dependency-governed parallel execution, repository reconciliation and evidence-based acceptance. The programme is a delivery contract, not a claim that implementation or production acceptance is complete.

## Frontend workspace coverage

See [recovered repository and frontend reconciliation](docs/frontend/recovered-repository-frontend-reconciliation-2026-12-12.md) for the 2026-12-12 comparison of both repositories, the original frontend file disposition register, documentation reconciliation requirements and open-source reuse policy.

See [Phase 122 91-module frontend coverage and catalogue guard](docs/frontend/91-module-coverage-phase-122.md) and the [complete frontend coverage matrix](docs/frontend/91-module-frontend-coverage-matrix.md) for the module-by-module UI traceability and catalogue contract tests.

See [Phase 121 academic term dependency workspace](docs/frontend/academic-term-dependency-workspace-phase-121.md) for term dependency registration, review and reasoned release.

See [Phase 120 academic administration API response integrity](docs/frontend/academic-admin-api-response-integrity-phase-120.md) for runtime validation and stale-response protection across calendars, published policies and organization hierarchies.

See [Phase 119 academic calendar policy workspace](docs/frontend/academic-calendar-policy-workspace-phase-119.md) for versioned tenant policy management, publishing, retirement and audit history.

See [Phase 118 dedicated role workspaces](docs/frontend/role-workspaces-phase-118.md) for academic administration, university management and platform operations navigation.

See [Phase 117 faculty workspace navigation](docs/frontend/faculty-workspace-navigation-phase-117.md) for role-based faculty navigation and honest API capability states.

See [Phase 116 student released-results pagination integrity](docs/frontend/student-results-pagination-integrity-phase-116.md) for cross-page duplicate detection and its automated tests.

See [Phase 116 MAC environment configuration](docs/frontend/mac-environment-control-phase-116.md) for the central environment inventory and Vercel synchronization workspace, with explicit API-pending boundaries.

See [Phase 115 Gradebook workflow tabs](docs/frontend/gradebook-workflow-tabs-phase-115.md) for recovered workflow coverage, accessible navigation and API-pending boundaries.

See [Phase 114 academic frontend contract tests](docs/frontend/academic-frontend-contract-tests-phase-114.md) for Gradebook and released-results response validation coverage.

See [Phase 113 frontend test foundation](docs/frontend/frontend-test-foundation-phase-113.md) for the dependency-free OIDC verification tests and the remaining component-test migration plan.

See [Phase 111 recovered frontend parity](docs/frontend/recovered-frontend-parity-phase-111.md) for the original-repository artifact inventory, Gradebook workflow gaps and recovered frontend test backlog.

See [Phase 112 OIDC ID-token verification parity](docs/frontend/oidc-id-token-validation-phase-112.md) for restored JWKS signature and nonce validation in the active sign-in flow.

See [Phase 110 student released-results pagination safety](docs/frontend/student-released-results-pagination-phase-110.md) for stale-request protection, cursor-loop detection and cross-page snapshot integrity.

See [Phase 109 Gradebook response validation](docs/frontend/gradebook-response-validation-phase-109.md) for defensive response validation, offering ownership checks and stale-load protection.

See [Phase 108 shareable workspace navigation](docs/frontend/shareable-workspace-navigation-phase-108.md) for deep links, browser history restoration and safe invalid-route fallback.

See [Phase 107 domain workspace accessibility](docs/frontend/domain-workspace-accessibility-phase-107.md) for shared component reuse and tab-panel accessibility improvements.

See [Phase 105 frontend workspace coverage](docs/frontend/workspace-coverage-phase-105.md) for the additional 22 navigation destinations, shared workspace behavior, explicit completion boundaries and next implementation sequence. See [Phase 106 governance workspace migration](docs/frontend/governance-workspaces-phase-106.md) for the recovered MAC, MAD, policy and audit interfaces integrated into the current application.

## Governance

See [CONTRIBUTING.md](CONTRIBUTING.md), [SECURITY.md](SECURITY.md), [GitHub repository security and CI setup](docs/engineering/github-repository-setup.md) and the documents under `docs/`.

## Recovered repository reconciliation

The recovered original repository is being reconciled with this 91-module development baseline. See [the reconciliation record](docs/engineering/recovered-repository-reconciliation-2026-12-11.md); do not conflate the 91 atomic modules with the original repository's 32-module delivery register or 38 workspace destinations.


### MongoDB integration-test topology

CI starts a three-member MongoDB replica set (one primary and two secondaries) for integration tests. See [the CI topology and acceptance boundary](docs/testing/mongodb-replica-set-ci.md).


## Deployment readiness and verified frontend capabilities

See [deployment capability and provider adapter strategy](docs/deployment/README.md) for credential-gated Vercel and shared-hosting workflow templates, Namecheap/Bluehost preparation, security boundaries and the MAC deployment-control-plane roadmap.

See the [verified frontend capability demonstration](docs/frontend/capability-demonstration-2026-12-15.md) for the evidence-based status of MAD, MAC, Academic, Gradebook, Learning, Devices, Finance, Library and Transcripts. The in-chat explorer is a demonstration, not a live ULMS deployment.


## Dual-repository reconciliation

The companion repository `helloinnovators4/ulms` retains legacy API/security implementation and acceptance history that must be preserved while the broader 91-module frontend is reconciled. The canonical module catalogue and frontend coverage documents are now mirrored into both repositories. Track file-level and subsystem-level parity, rather than assuming matching commit histories or identical directory layouts, in [the repository parity register](docs/REPOSITORY-PARITY-REGISTER.md). Neither repository is independently declared complete or production-ready by this documentation sync.

## AI Education Ecosystem — Global Research Register

The [ULMS AI Education Ecosystem Global Technology and GitHub Repository Research Master Register](docs/research/ULMS-AI-Education-Ecosystem-Global-Technology-GitHub-Research-Master-Register-2026-12-28.md) records international product benchmarks, academic evidence, candidate repositories, technical/licence/security screening, mapping across the 15 AI products and additional capabilities, proposed technology stack, architecture, African affordability considerations, roadmap and production acceptance criteria.

**Strategic direction:** establish the shared ULMS Intelligence Core before building the 15 coordinated AI products. ULMS remains the institution-owned system of record; AI products integrate through versioned APIs/events, tenant-aware policy boundaries and human approval for consequential academic decisions. The register is a research baseline, not a claim that all candidates are production approved or that AI modules are implemented.

Architecture decision: [ADR-AI-001 — Establish the Shared ULMS Intelligence Core Before AI Products](docs/architecture/decisions/ADR-AI-001-shared-intelligence-core-first.md). This is the accepted strategic direction; specific third-party technology choices remain subject to proof-of-concept, licence, security and maintenance review.


## Canonical ULMS AI Education Ecosystem architecture

The **ULMS AI Education Ecosystem** is the integrated, multi-institution, multi-tenant and multi-campus university AI ecosystem. Its positioning is **“One Connected University AI Ecosystem.”** ULMS remains the original **University Learning Management System** and the institutional platform; the AI ecosystem extends ULMS and does not rename or replace it.

The approved five-layer architecture is:
1. **Education product layer:** AI Teacher & Classroom (delivered as **ULMS AI Lecturer & Classroom**), AI Curriculum & Discovery, AI Exams & Assessment, AI Admissions, Programme Matching, Essay Coach, Career Intelligence, Student Support, Research Intelligence and Institutional Intelligence.
2. **Shared ULMS Intelligence Core:** AI Orchestration Engine, Knowledge & RAG Infrastructure, Learner Intelligence, Identity/Access/Consent, Credentialing OS, AI Safety & Governance, Analytics & Evaluation, and Model Gateway & Metering.
3. **Universal Service Execution Fabric:** APIs, agents, MCP, connectors, payments, notifications, events and integrations.
4. **ULMS institutional platform:** MongoDB, identity, SIS, academic records, finance, courses, storage, MAC, workers and audit.
5. **Delivery channels:** web, PWA, mobile, voice, messaging, institutional dashboards and offline learning.

The five layers are one connected architecture, not five separate products. MongoDB remains the primary database. ULMS owns authoritative institutional records and authorization. AI services use approved APIs/events, scoped permissions and human approval for consequential decisions. The broader 15-product portfolio and the five-layer reference architecture are complementary: the ten product domains above are the ecosystem's principal user-facing capability groups; additional portfolio products and shared capabilities are mapped in the detailed architecture and research register.

See the [canonical five-layer architecture and implementation blueprint](docs/architecture/ULMS-AI-Education-Ecosystem-Canonical-Architecture.md), the [global technology and GitHub research register](docs/research/ULMS-AI-Education-Ecosystem-Global-Technology-GitHub-Research-Master-Register-2026-12-28.md), and [ADR-AI-001](docs/architecture/decisions/ADR-AI-001-shared-intelligence-core-first.md).

**Naming:** ULMS is the original LMS name. **ULMS AI Education Ecosystem** is the overall AI ecosystem. **ULMS AI Lecturer** is the AI teaching product within AI Teacher & Classroom. ODEI/OIPTECH names in external or supplied reference proposals are not adopted ULMS product or platform names.
