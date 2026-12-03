# ULMS module register

This is the source of truth for atomic module execution status. Workstreams are not modules; do not report their count as the total module count.

## Required module record
Stable ID; name; domain; owner; purpose/workflows; dependencies; data ownership and tenant scope; authorization; API/events; UI surfaces; acceptance criteria; required tests; documentation/operations; status; evidence; risks; review revision.

## Atomic module baseline

The initial atomic inventory is maintained in [catalog.md](catalog.md): 91 modules across 16 product-domain groupings. The repository-foundation workstream is tracked separately and is not counted as a product module. At this baseline: 0 implemented, 0 verified and 91 remaining. These are planning-scope counts and must change only with documented catalog revisions and evidence.

## Initial workstreams

| ID | Workstream | Status |
|---|---|---|
| WS-01 | Repository foundation and engineering governance | In progress |
| WS-02 | Identity and access management | In progress |
| WS-03 | Tenant and platform core | In progress |
| WS-04 | Academic core | Planned |
| WS-05 | Learning operations | Planned |
| WS-06 | Grades, results and academic records | Planned |
| WS-07 | Transcript management | Planned |
| WS-08 | Staff and faculty | Planned |
| WS-09 | Finance | Planned |
| WS-10 | Library | Planned |
| WS-11 | Communication and notices | Planned |
| WS-12 | MAC | Planned |
| WS-13 | MAD | Planned |
| WS-14 | Integrations and orchestration | Planned |
| WS-15 | Developer APIs and SDKs | Planned |
| WS-16 | Offline, synchronization and Device SDK | Planned |
| WS-17 | Operations and observability | Planned |

## Foundation components (not product-module completion)

| Component | Status | Evidence |
|---|---|---|
| Repository governance baseline | In progress | Root policy and docs committed |
| React/Vite/Tailwind/PWA shell | In progress | `apps/web` scaffold |
| NestJS/Fastify API shell | In progress | `services/api` scaffold |
| OpenAPI bootstrap and liveness route | In progress | API bootstrap and health controller |
| MongoDB connection lifecycle | In progress | Managed connection and readiness probe scaffold committed |
| Tenant-safe repositories, migrations and indexes | Planned | Not implemented |
| Credential resolver and authentication guard | In progress | Bearer credential boundary committed; default resolver rejects until a real provider is configured |
| RBAC/ABAC enforcement primitives | In progress | Route permission/role guard and service-level tenant-aware policy evaluator committed; integration pending |
| MFA enrollment and challenge | Planned | Requirements only; trusted MFA assertion contract defined |
| Tenant context enforcement primitives | In progress | Global guard, async context propagation and tenant-scoped MongoDB filter helper committed; full enforcement and tests pending |
| Transactional outbox and durable events | Planned | Requirements only |
| Offline durable synchronization | Planned | PWA configuration only |

Atomic module decomposition baseline v0.1.0 is now recorded in [catalog.md](catalog.md). Current catalog counts: 91 total, 0 implemented, 0 verified, 91 remaining. Expand the catalog through documented scope revisions as additional requirements are confirmed.
