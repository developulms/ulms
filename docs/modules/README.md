# ULMS module register

This is the source of truth for atomic module execution status. Workstreams are not modules; do not report their count as the total module count.

## Required module record
Stable ID; name; domain; owner; purpose/workflows; dependencies; data ownership and tenant scope; authorization; API/events; UI surfaces; acceptance criteria; required tests; documentation/operations; status; evidence; risks; review revision.

## Initial workstreams

| ID | Workstream | Status |
|---|---|---|
| WS-01 | Repository foundation and engineering governance | In progress |
| WS-02 | Identity and access management | Planned |
| WS-03 | Tenant and platform core | Planned |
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
| MongoDB-native persistence runtime | Planned | Driver listed; connection/repositories absent |
| Identity, RBAC/ABAC and MFA | Planned | Requirements only |
| Tenant-isolation enforcement | Planned | Requirements only |
| Transactional outbox and durable events | Planned | Requirements only |
| Offline durable synchronization | Planned | PWA configuration only |

Atomic module decomposition is still required. Until atomic IDs, dependencies and acceptance criteria are approved, total/built/remaining product-module counts remain unbaselined. Verified product modules: 0.
