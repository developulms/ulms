# ULMS implementation roadmap

**Baseline:** Repository bootstrap and initial application/API scaffolds are committed. Product-domain implementation remains ahead. This roadmap is an evidence-based status snapshot, not a claim that open pull-request changes are already on `main`.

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
| Repository structure and governance docs | In progress | Repository layout, contribution/security policies and documentation committed |
| React application shell | In progress | `apps/web`; preview only, no complete domain workflows |
| Responsive approved-style interface foundation | In progress | Multi-card workspace preview; design direction preserved |
| PWA configuration | In progress | Manifest/plugin scaffold; offline sync not implemented |
| NestJS/Fastify API shell | In progress | `services/api` |
| OpenAPI and domain APIs | In progress | OpenAPI setup, health endpoints and initial academic calendar endpoints |
| MongoDB-native persistence foundation | In progress | Managed connection, tenant-scoped repository, migrations, replica-set transaction boundary and outbox committed; live DB integration pending |
| Tenant context and authentication | In progress | Fail-closed credential adapter boundary, tenant guard, async context and scoped repository; real identity provider not configured |
| RBAC and ABAC | In progress | Route-level permission/role guard and service-level policy evaluator committed; domain-wide policy coverage pending |
| Transactional outbox | In progress | Transaction-bound writer, lease/retry/dead-letter dispatcher and migration committed; transport/worker scheduling pending |
| Academic organization hierarchy | In progress | Tenant-scoped campus/faculty/school/department API, parent validation and migration 0004 committed |
| Academic calendar and terms | In progress | Tenant-scoped create/list/read/publish API, validation and migration 0003; UI and live integration tests pending |
| Workspace CI | In progress | CI, CodeQL and repository governance pass on inspected PR heads #18, #28 and #30–#39; Dependency Review fails because GitHub Dependency Graph is disabled. Frozen-lockfile proposal remains open in PR #18 |
| Branch protection | Not verified | Live settings not verified; owner must confirm protection on `main` |

## Current pull-request and repository gate snapshot — 2026-12-03

- PR #18 (frozen pnpm lockfile and frozen-install CI): CI, CodeQL and repository governance pass on its inspected head; Dependency Review fails because Dependency Graph is disabled. Not merged.
- PR #28 (readiness requires trusted authentication): CI, CodeQL and repository governance pass on its inspected head; Dependency Review fails for the same repository setting. Not merged.
- PRs #30–#38: CI, CodeQL and repository governance pass on inspected heads; Dependency Review fails for the same repository setting. Not merged.
- PR #39 (documentation reconciliation): CI, CodeQL and repository governance pass on its inspected head; Dependency Review fails for the same repository setting. Not merged.
- Do not merge any of these PRs until Dependency Graph is enabled and every required check passes on the current PR head. Do not disable or bypass Dependency Review.
- Branch protection/ruleset for `main` remains not verified through the connected integration. The repository owner must confirm it in GitHub Settings.
- The connected integration cannot change the repository's Code security and analysis settings. Owner action: enable Dependency Graph, then rerun Dependency Review on affected PRs.

## Progress accounting
- Workstreams: 17.
- Atomic modules in catalog v0.1.0: 91.
- In-progress modules: 6 (PLT-001, PLT-005, IAM-003, IAM-004, ACA-001 and INT-003).
- Fully implemented modules: 0.
- Verified modules: 0.
- Planned/not-started modules: 85.
- Remaining modules: 91 (includes in-progress work).
- Repository foundation and frontend/backend scaffolds are not counted as completed product modules.

Do not confuse workstreams with atomic modules. A module becomes fully implemented only when its complete scope and acceptance criteria are delivered; verification additionally requires passing tests, security/tenant checks and documentation evidence.

## Delivery sequence
1. Resolve the repository Dependency Graph setting; then complete the frozen-lockfile PR #18 gate and verify a clean frozen install on `main`.
2. Refine the 91-module catalog as detailed institutional requirements are confirmed; maintain dependencies and acceptance criteria.
3. Complete shared foundations: identity, tenant context, authorization, audit, configuration and eventing.
4. Implement business domains with tests and documentation.
5. Implement MAC and MAD on shared platform foundations.
6. Add integrations, developer ecosystem and offline/device capabilities.
7. Verify deployment, security, backup, recovery and operational readiness.

Preserve approved architecture and interface. Any change requires a documented decision.
