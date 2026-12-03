# ULMS implementation roadmap

**Baseline:** Repository bootstrap and initial application/API scaffolds committed. Product-domain implementation remains ahead.

## Status definitions
- Planned — specified, not started.
- In progress — active implementation exists in repository.
- Implemented, unverified — code exists but verification is incomplete.
- Verified — acceptance criteria, required tests and documentation pass.
- Blocked — dependency/external issue prevents progress.
- Deferred — postponed with rationale.

## Workstream register

| Workstream | Scope | Status |
|---|---|---|
| Repository foundation | Structure, governance, docs, CI | In progress |
| Identity and access | Authentication, MFA, RBAC, ABAC, privileged access | In progress |
| Tenant/platform core | Tenant lifecycle, context, configuration | In progress |
| Academic core | Academic structures, terms, courses, enrolment | In progress |
| Learning operations | Learning delivery, content, activities, assessment | Planned |
| Grades and records | Grade entry, results, academic records | Planned |
| Transcripts | Academic transcript management | Planned |
| Staff/faculty | Profiles and academic responsibilities | Planned |
| Finance | Fees, payments, financial administration | Planned |
| Library | Resources and circulation | Planned |
| Communication | Notices and institutional communication | Planned |
| MAC | Master Admin Console | Planned |
| MAD | Master Admin Dashboard | Planned |
| Integrations | Providers, webhooks, events, payments, hosting | In progress |
| Developer ecosystem | APIs and SDKs | Planned |
| Offline/device | IndexedDB, Service Workers, sync, Device SDK | Planned |
| Operations | Observability, backup, recovery, deployment | Planned |

## Cross-cutting foundation status

| Foundation | Status | Evidence/limitation |
|---|---|---|
| Academic calendar and term API | In progress | Initial tenant-scoped calendar lifecycle and migration committed; UI and integration tests pending |
| Repository structure and governance docs | In progress | Initial folders and governance documents committed |
| React application shell | In progress | `apps/web`; no complete domain workflows |
| Responsive approved-style interface foundation | In progress | Multi-card workspace preview; not a finished product UI |
| PWA configuration | In progress | Manifest/plugin scaffold; offline sync not implemented |
| NestJS/Fastify API shell | In progress | `services/api` |
| OpenAPI and liveness endpoint | In progress | Swagger setup and `/api/health/live`; no domain APIs |
| MongoDB-native persistence foundation | In progress | Managed connection, tenant-scoped collection boundary, migration runner, replica-set transaction wrapper and outbox writer/dispatcher committed; live DB integration remains pending |
| Tenant context and request membership guard | In progress | Global guard, AsyncLocalStorage propagation and scoped-query helper committed; authentication and comprehensive enforcement remain outstanding |
| Workspace CI | In progress | Typecheck/build/test job added; lockfile PR #12 pending and dependency-review check blocked by repository Dependency Graph setting |
| Branch protection | Not verified | GitHub integration cannot read protection settings; owner verification required |

## Progress accounting
- Workstreams: 17.
- Verified product modules: 0.
- Implemented product modules: 0.
- Atomic modules in catalog v0.1.0: 91.
- In-progress product modules: 5 (PLT-001, IAM-003, IAM-004, ACA-001 and INT-003).
- Planned product modules: 86.
- Implemented product modules: 0.
- Verified product modules: 0.
- Product modules not yet complete: 91.
- Repository foundation and frontend/backend scaffolds: in progress; these are not counted as completed product modules.

Do not confuse workstreams with atomic modules. Publish authoritative built/remaining counts only after module decomposition and evidence-based status review.

## Delivery sequence
1. Complete repository governance, workspace bootstrap and CI, including committed lockfile and frozen installs.
2. Refine the 91-module catalog as detailed institutional requirements are confirmed; maintain dependencies and acceptance criteria.
3. Complete shared foundations: identity, tenant context, authorization, audit, configuration and eventing.
4. Implement business domains with tests and documentation.
5. Implement MAC and MAD on shared platform foundations.
6. Add integrations, developer ecosystem and offline/device capabilities.
7. Verify deployment, security, backup, recovery and operational readiness.

Preserve approved architecture and interface. Any change requires a documented decision.
