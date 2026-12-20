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

- Repository governance and architecture documentation: committed.
- React/Vite/Tailwind/PWA application shell: scaffold committed; visual shell is a foundation preview, not a complete institutional UI.
- NestJS/Fastify API: scaffold committed with OpenAPI, liveness/readiness endpoints and initial academic calendar endpoints.
- MongoDB connection lifecycle, tenant-scoped collection boundary, versioned migrations, replica-set transaction wrapper and transactional outbox foundations: committed; CI now verifies real replica-set commit/rollback behavior, while production topology and failover verification remain outstanding.
- Tenant context, tenant-scoped MongoDB repository, immutable authenticated-principal snapshots, verified tenant-job context, route-level RBAC, ABAC decision-boundary validation and HTTP interceptor lifecycle tests: merged; concrete identity provider, session lifecycle, MFA workflows and comprehensive production integration remain outstanding.
- Academic foundations: tenant-scoped organization hierarchy and academic calendar APIs, hierarchy/calendar validation, tenant-aware indexes and transactional outbox events committed as in-progress modules. PR #84 merged permission-guarded draft academic-term editing, PR #110 added optimistic concurrency for term replacement, and PR #115 merged draft calendar metadata editing with term-boundary revalidation, snapshot-based optimistic concurrency and transactional outbox coverage after all five exact-head checks passed; the academic calendar product module remains in progress.
- Identity/security: fail-closed authentication adapter, immutable principal snapshots, tenant-aware route RBAC and trusted-principal ABAC checks merged. System-worker identity and append-only audit foundations are merged but remain inactive until a production verifier, worker runtime and insert-only audit database permissions are configured.
- Durable events: transaction-bound writer, strict payload snapshots, lease/retry/dead-letter repository, forward-only validator migration and module-private dispatcher merged; no production transport, scheduled worker or replay tooling is configured.
- Academic business domain: initial academic calendar and term API is in progress; other academic/learning workflows remain planned.
- Offline synchronization and production operations: not yet implemented.
- Workspace CI: frozen-lockfile install, typecheck, workspace build, API tests, CodeQL, Dependency Review and repository governance are enforced in PR workflows. PR #79 expanded the React frontend workspace and added API-backed academic calendar/organization screens; PR #80 added a searchable explorer for all 91 catalog modules. Both passed all four required exact-head workflows before merge. `main` branch protection still requires owner-side configuration and verification.
- Canonical 91-module programme: 22 In progress, 69 Planned, 0 fully implemented and verified. In-progress labels indicate partial or active delivery, not completion; whole-module acceptance remains evidence-gated. See the [module catalog](docs/modules/catalog.md) and [global ecosystem research and implementation audit](docs/research/ULMS-global-ecosystem-research-and-implementation-audit-2026-12-20.md).

See [roadmap](docs/roadmap/README.md), [module register](docs/modules/README.md) and [workspace bootstrap status](docs/engineering/workspace-bootstrap.md).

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
