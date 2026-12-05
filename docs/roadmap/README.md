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
| MongoDB-native persistence foundation | In progress | Managed connection, tenant-scoped repository, versioned migrations and replica-set transaction boundary committed; CI now executes a live MongoDB 7.0 replica-set commit/rollback integration test (54 API tests passed on PR #35); production topology, failover and operational verification remain pending |
| Tenant context and authentication | In progress | Deep immutable tenant-context snapshots, immutable request-principal snapshots, verified tenant-job envelopes and HTTP interceptor lifecycle tests merged; production OIDC/SAML provider, session lifecycle and MFA workflows remain unconfigured |
| RBAC and ABAC | In progress | Tenant-membership-aware route RBAC and trusted-principal ABAC decision-boundary validation merged; domain-wide policy coverage and production privileged policies remain pending |
| Transactional outbox | In progress | Transaction-bound writer, immutable bounded payload snapshots, hardened tenant repository boundary, forward-only validator migration and module-private dispatcher merged; production transport, scheduled worker, replay tooling and operational metrics remain pending |
| Academic organization hierarchy | In progress | Tenant-scoped campus/faculty/school/department API, parent validation and migration 0004 committed |
| Academic calendar and terms | In progress | Tenant-scoped create/list/read/publish API, validation and migration 0003; UI and live integration tests pending |
| Workspace CI | In progress | Workspace install/typecheck/build, API tests, CodeQL, repository governance and Dependency Review have passed on the recently merged security work. Reproducible frozen-lockfile enforcement remains open in PR #18; branch protection/ruleset is still not verified |
| Branch protection | Not verified | Live settings not verified; owner must confirm protection on `main` |

## Current pull-request and repository gate snapshot — 2026-12-05

### Merged engineering work
- PR #31 — verified tenant background-job envelope and execution context.
- PR #34 — deeply immutable tenant-context snapshots and validation.
- PR #35 — transaction cleanup semantics and live MongoDB replica-set CI; its run passed 54 API tests with zero failures and zero skips.
- PR #38 — authentication principal validation/snapshotting and tenant-aware route RBAC.
- PR #39 — CI, security and roadmap documentation reconciliation.
- PR #42 — ABAC trusted-principal decision-boundary validation.
- PR #43 — strict tenant repository update/aggregation boundaries, raw-collection access test, outbox hardening, dispatcher encapsulation and forward-only outbox validator migration.
- PR #44 — HTTP tenant-context interceptor lifecycle regression suite.
- PR #45 — fail-closed system-worker identity and append-only audit foundation. This is not production activation: the verifier remains unconfigured and the module is not imported into the API runtime.

### Superseded pull requests
- PR #32 was closed after its immutable principal snapshot work was incorporated and strengthened in PR #38.
- PR #33 was closed after its outbox and tenant repository changes were rebased and merged through PR #43.
- PR #36 was closed after its ABAC decision-boundary work was rebased and merged through PR #42.
- PR #37 was closed after its interceptor lifecycle tests were rebased and merged through PR #44.

### Remaining repository gates
- PR #18 remains open for frozen pnpm lockfile and frozen-install enforcement.
- PR #28 remains open for readiness behavior while trusted authentication is unconfigured.
- PRs #19–#30 include remaining tenant/session, academic-service integration, audit and documentation work; each must be re-evaluated against the merged implementations to avoid duplicate scope.
- Dependency Review previously failed on older PR heads. Re-runs now pass on the recently merged and refreshed security PRs; every future merge still requires all checks to pass on the exact current head.
- The production identity provider, worker credential issuer/verifier, insert-only audit database role, durable outbox transport, replay tooling and production worker runtime are not configured.
- Branch protection/ruleset for `main` remains not verified through the connected integration. The repository owner must confirm required reviews, required status checks and restrictions in GitHub Settings.

Do not bypass required checks or merge a PR with conflicts, stale head checks or unverified required gates.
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
1. Complete the frozen-lockfile PR #18 gate and verify a clean frozen install on `main`; keep Dependency Review required on every PR.
2. Refine the 91-module catalog as detailed institutional requirements are confirmed; maintain dependencies and acceptance criteria.
3. Complete shared foundations: identity, tenant context, authorization, audit, configuration and eventing.
4. Implement business domains with tests and documentation.
5. Implement MAC and MAD on shared platform foundations.
6. Add integrations, developer ecosystem and offline/device capabilities.
7. Verify deployment, security, backup, recovery and operational readiness.

Preserve approved architecture and interface. Any change requires a documented decision.
