# ULMS parallel engineering programme checkpoint — 2026-12-29

## Purpose

This is an execution checkpoint for the 91-module ULMS programme across 16 workstreams. It is not a module-completion declaration and does not replace the canonical catalogue, module specifications, acceptance register, or existing implementation branches.

## Verified baseline at this checkpoint

- Primary repository: `developulms/ulms`.
- Primary `main` head inspected: `2a0a56256490a52e73e58d7db3e258116a6ebffc` (LRN-007 attendance policy input-boundary hardening, 2026-12-28 12:22 UTC).
- Companion repository: `helloinnovators4/ulms`.
- Companion `main` head inspected: `ffc8f09bd4d77efad96691d32e0ddad6c08fe30d` (parallel refund/library evidence update, 2026-12-28 06:02 UTC).
- Recursive repository trees inspected: 1,393 entries in primary and 602 entries in companion. Tree-entry counts are not module completion measures.
- Canonical programme scope remains 91 unique modules across 16 workstreams. Latest inspected 91-module frontend acceptance register records 91 In Progress, 0 Planned and 0 verified. In Progress means partial or active delivery, not completion.
- Open pull requests observed: 43 in primary and 21 in companion. These counts include stacked, draft, documentation and potentially stale-base work; they are not independent deliverables.

## Newly verified implementation evidence

### Primary repository

- PR #1316, LRN-007 attendance policy input-boundary hardening, is merged at `2a0a562`.
- PR #1314, LIB-001 circulation/hold policy evidence hardening, is merged at `3d91624`.
- The observed mainline push workflows for CI, repository governance, CodeQL and API container image completed successfully at `2a0a562`.
- These are focused policy/security increments. They do not establish full module acceptance.

### Companion repository

- PR #455 (LIB-001 catalogue input policy), #454 (FIN-006 refund transition evidence), #456 (ACA-007 progression evidence) and #457 (finance evidence proxy hardening) remain open draft PRs at the time inspected.
- Exact-head workflow lookups for the observed heads of #454–#457 returned successful CI, CodeQL, dependency audit and repository governance runs.
- Passing focused workflows do not establish service integration, persistence, complete lifecycle, frontend journeys or module acceptance. Draft status is preserved.

## Parallel work programme

Continue work in independent lanes, integrating shared foundations rather than waiting for one module to finish before starting another:

1. Platform and tenant foundations — immutable verified tenant context, provisioning lifecycle, configuration registry, feature policy and tenant isolation.
2. Identity and access — OIDC/session lifecycle, MFA, RBAC/ABAC, privileged access, identity provisioning, audit and secret/credential boundaries.
3. Academic administration — calendar, institutional hierarchy, faculties, programmes, curriculum, courses, cohorts, admissions/enrolment, progression and timetable.
4. Learning operations — course spaces, content/resources, assignments, assessment, gradebook, attendance and collaboration.
5. Grades and records — attributed grade entry, independent review, result release, records and transcript lifecycle.
6. Student/staff/faculty — identity profiles, responsibilities, availability, service records and effective-dated assignments.
7. Finance — ledger, fee schedules, payment events, refunds, reconciliation, financial controls and audit coupling.
8. Library — catalogue, digital resources, holdings, circulation, reservations, fines and inventory.
9. Communications — announcements, audiences, templates, preferences, inbox, durable dispatch and delivery evidence.
10. MAC — privileged tenant/platform commands, environment configuration, credential broker, demo-data governance, integrations and deployment control.
11. MAD — read-only platform health, tenant activity, service performance, resource and financial visibility, alerting and evidence.
12. Integration/orchestration — adapters, webhooks, durable events, payment and hosting orchestration, retries and compensation.
13. Developer ecosystem — API contracts, credentials/scopes/quotas, SDKs, compatibility and developer operations.
14. Offline/device — tenant-bound local storage, durable sync, conflict handling, device trust and revocation.
15. Operations/reliability — workers, scheduling, observability, incident response, backup/restore, release and rollback.
16. Analytics/search — reporting, governed exports, cross-domain search, data quality and operational insights.

## Immediate execution priorities

- Refresh every open PR against current target ancestry. Identify stale bases, stacked dependencies, duplicate/superseded drafts, review requirements and exact-head workflow evidence before promotion.
- Advance partial modules from policy-only foundations into authenticated service/controller integration, durable MongoDB persistence, transaction-coupled audit/outbox, tenant and authorization checks, idempotency/concurrency handling, and user-facing workflows.
- Continue replica-set integration tests for tenant isolation, rollback, retries, primary election/failover and cross-module lifecycle races.
- Keep primary and companion implementations native to their respective architectures. The primary uses `services/api`, `packages/` and lower-case `docs/`; the companion uses `apps/api` and upper-case `DOCS/`. Port behavior and tests deliberately; do not wholesale-copy architecture-specific files.
- Keep the 91-module catalogue, 16-workstream register, frontend traceability, module specifications and live-acceptance evidence synchronized.
- Preserve draft status where review/acceptance is incomplete. Do not merge a draft, infer success from tests merely existing, or close a branch until replacement evidence is verified.

## Module acceptance gate

A module remains In Progress until all applicable gates are evidenced: domain implementation; authenticated API and authorization; immutable tenant scoping; durable persistence and migrations/indexes; audit and event/outbox coupling; idempotency, concurrency and failure recovery; unit/contract/replica-set tests; frontend journey and accessibility; telemetry and operational runbook; synchronized documentation; and live authenticated acceptance where production status is claimed.

Production acceptance additionally requires deployment evidence, real environment configuration, operational monitoring, recovery/rollback evidence and a successful end-to-end user journey. External provider credentials and institution-owned policy decisions must be recorded as dependencies, not silently simulated.

## Repository parity and safety

- Do not overwrite or replace either repository wholesale.
- Do not assume the repositories have identical histories or source layout.
- Do not merge the companion's open PRs solely because automated checks passed; retain draft/review controls.
- Do not count merged policy increments as complete modules.
- Do not report the 91 modules as complete. The verified catalogue baseline is 0 fully verified modules.
- Record every new implementation increment with its exact commit, changed paths, tests and workflow run IDs.

## Scope of this checkpoint

This commit records a verified baseline and an execution plan. It does not claim that code for all 16 workstreams was changed in this checkpoint, that all outstanding work is resolved, or that a production deployment has been accepted.
