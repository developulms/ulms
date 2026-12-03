# ULMS implementation roadmap

**Baseline:** New repository bootstrap. This is a plan, not evidence that product modules are built.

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
| Identity and access | Authentication, MFA, RBAC, ABAC, privileged access | Planned |
| Tenant/platform core | Tenant lifecycle, context, configuration | Planned |
| Academic core | Academic structures, terms, courses, enrolment | Planned |
| Learning operations | Learning delivery, content, activities, assessment | Planned |
| Grades and records | Grade entry, results, academic records | Planned |
| Transcripts | Academic transcript management | Planned |
| Staff/faculty | Profiles and academic responsibilities | Planned |
| Finance | Fees, payments, financial administration | Planned |
| Library | Resources and circulation | Planned |
| Communication | Notices and institutional communication | Planned |
| MAC | Master Admin Console | Planned |
| MAD | Master Admin Dashboard | Planned |
| Integrations | Providers, webhooks, events, payments, hosting | Planned |
| Developer ecosystem | APIs and SDKs | Planned |
| Offline/device | IndexedDB, Service Workers, sync, Device SDK | Planned |
| Operations | Observability, backup, recovery, deployment | Planned |

## Progress accounting
- Workstreams: 17.
- Verified product modules: 0.
- Implemented product modules: 0.
- Atomic module total and remaining count: not yet baselined; decomposition and acceptance criteria are required first.
- Repository foundation: bootstrap in progress.

Do not confuse workstreams with atomic modules. Publish authoritative built/remaining counts only after module decomposition and evidence-based status review.

## Delivery sequence
1. Repository governance and structure.
2. Atomic module decomposition, dependencies and acceptance criteria.
3. TypeScript workspace and CI quality gates.
4. Shared foundations: identity, tenant context, authorization, audit, configuration, eventing.
5. Business domains, each with tests and documentation.
6. MAC and MAD using shared platform services.
7. Integrations and offline/device.
8. Deployment, security, recovery and operational verification.

Preserve approved architecture and interface. Any change requires a documented decision.
