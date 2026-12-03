# Approved ULMS architecture

**Status:** Approved baseline; implementation is staged.

## Product
Autonomous, seamlessly extensible, multi-tenant, multi-dimensional university LMS with modular, multi-card, multi-tabbed interfaces. Maintain the approved clean, clear, professional interface direction across responsive web and PWA experiences. Do not redesign the approved concept without an explicit decision.

## Application
React, TypeScript, Vite and Tailwind CSS. Responsive web/PWA, modular interface composition, reusable components and dedicated specialised-operation interfaces.

## Backend
Node.js, TypeScript, NestJS using the Fastify adapter. Modular business domains, REST APIs, OpenAPI contracts, WebSockets and background workers.

## Data — MongoDB native
MongoDB-native persistence; production replica-set deployment; tenant-scoped collections and trusted tenant context; transactional workflows; controlled indexes; versioned schema migrations; transactional outbox; backup and recovery design.

## Identity and security
RBAC, ABAC, tenant isolation, MFA, privileged-access controls, audit and secret management.

## Integrations
Provider adapters, authenticated webhooks, durable events, payment orchestration, hosting orchestration, developer APIs and SDKs.

## Offline and hardware
IndexedDB, Service Workers, durable synchronization and ULMS Device SDK. Define offline authorization, data freshness, conflict resolution and secure local storage.

## Shared platform foundations
Identity, tenant context, authorization, audit, configuration, eventing, observability and integration management are shared capabilities with stable contracts.

## MAC and MAD
**MAC — Master Admin Console:** privileged platform control plane for tenant lifecycle, configuration, security policies, integrations, infrastructure and ecosystem governance.
**MAD — Master Admin Dashboard:** operational visibility for platform health, tenant activity, service performance, resource use, financial metrics and alerts.
They use shared platform services, authorization policies and audit infrastructure. A tenant provisioned in MAC should have onboarding progress, resource consumption, service health and operational state visible in MAD.

## Demo-data governance
MAC supports enable/disable, hide/unhide and removal of synthetic demo data. Demo datasets are isolated, identifiable, non-production and safely removable. No automatic production seeding.

## Change control
Architecture or interface changes require an explicit documented decision, rationale, impact and approval. Benchmarking does not itself authorize redesign.
