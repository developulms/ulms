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

A scaffold, specification or placeholder is not a completed product module. See [roadmap](docs/roadmap/README.md) and [module register](docs/modules/README.md) for evidence-based status.

## Current status

Initial repository bootstrap. Product modules are not yet implemented or verified. Atomic module totals remain unbaselined until workstreams are decomposed into individually testable modules.

## Governance

See [CONTRIBUTING.md](CONTRIBUTING.md), [SECURITY.md](SECURITY.md) and the documents under `docs/`.
