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
- MongoDB connection lifecycle, tenant-scoped collection boundary, versioned migrations, replica-set transaction wrapper and transactional outbox writer/dispatcher: committed; live database validation, transport integration and worker scheduling remain outstanding.
- Tenant context, tenant-scoped MongoDB repository, authentication adapter boundary, route-level RBAC and service-level ABAC foundations: committed; concrete identity provider, MFA workflows and comprehensive integration verification remain outstanding.
- Academic foundations: tenant-scoped organization hierarchy and academic calendar APIs, hierarchy/calendar validation, tenant-aware indexes and transactional outbox events committed as in-progress modules.
- Identity/security: fail-closed authentication adapter, tenant guard, route-level RBAC and service-level ABAC foundations committed; real identity provider, session lifecycle, MFA enrollment/challenge and audit pipeline remain outstanding.
- Durable events: transactional outbox writer, dispatcher, retry/dead-letter handling and schema migration committed; no production transport or scheduled worker is configured.
- Academic business domain: initial academic calendar and term API is in progress; other academic/learning workflows remain planned.
- Offline synchronization and production operations: not yet implemented.
- Workspace CI: install/typecheck/build/test pipeline added; latest observed `main` CI, CodeQL and repository-governance runs pass. Lockfile PR #18 is open; Dependency Review requires GitHub Dependency Graph to be enabled.
- Atomic module catalog v0.1.0: 91 modules; 6 in progress, 0 fully implemented, 0 verified, 85 not started, 91 remaining (including in-progress work). See [module catalog](docs/modules/catalog.md). Do not count scaffolds or workstreams as completed modules.

See [roadmap](docs/roadmap/README.md), [module register](docs/modules/README.md) and [workspace bootstrap status](docs/engineering/workspace-bootstrap.md).

## Governance

See [CONTRIBUTING.md](CONTRIBUTING.md), [SECURITY.md](SECURITY.md), [GitHub repository security and CI setup](docs/engineering/github-repository-setup.md) and the documents under `docs/`.
