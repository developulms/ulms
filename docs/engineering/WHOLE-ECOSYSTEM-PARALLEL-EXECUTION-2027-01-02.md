# ULMS whole-ecosystem parallel execution checkpoint — 2 January 2027

**Purpose:** Live engineering control record for the whole ULMS ecosystem. This is not a completion claim and does not replace the canonical 91-module register.

## Scope and governing decisions

- Deliver the complete responsive React/TypeScript/Vite/Tailwind web and PWA frontend, integrated with the NestJS/Fastify API and MongoDB-native persistence.
- Advance all 91 modules concurrently across their dependency-aware workstreams. Keep partial and planned work moving alongside already active modules.
- Preserve the approved ULMS dashboard, MAC/MAD design, modular workspaces and the ten-domain ULMS AI Education Ecosystem.
- ULMS owns its canonical domain engines, data models, APIs, event contracts, identity/session services, assessment, analytics, credentials, offline/device synchronization and developer platform. External standards may inform interoperability but are not core runtime dependencies.
- MAC is the privileged platform control plane; MAD is its operational visibility plane. Hosting, deployment and environment configuration must be governed through MAC.
- Do not use synthetic demo fixtures in production. Do not expose secrets to browser code, logs or repository content.

## Repository evidence at this checkpoint

Repository: https://github.com/developulms/ulms  
Default branch: `main`  
Audited main commit: `c88719b8d5a5c06eacbf765db633b4ca712eba4b`  
Audited tree: 1,478 entries (recursive Git tree, not a module count).

The latest observed push workflows for that commit—repository governance, API container image, frontend hosting validation, continuous integration and CodeQL—completed successfully. This establishes only the checks those workflows execute; it is not live production acceptance.

The repository contains a substantial modular web application, NestJS API, MongoDB migrations, tests, deployment workflows, PWA support and MAC/MAD workspaces. The module catalogue contains 91 unique modules. Its current roadmap labels are all **In progress** and the live-acceptance register records **0 verified**. A route, component, merged PR or passing unit test does not by itself verify a module.

## ULMS AI status

The ten approved products are:
1. Autonomous ULMS Lecturer
2. AI Curriculum & Discovery
3. AI Exams & Assessment
4. AI Admissions
5. AI Programme Matching
6. AI Essay Coach
7. AI Career Intelligence
8. AI Student Support
9. AI Research Intelligence
10. AI Institutional Intelligence

Merged foundations include specialist product profiles, authenticated tenant/owner-scoped conversations, provider gateway, durable worker execution, checkpoints, cancellation, streaming, opt-in memory, approval foundations, usage metering, provider status and server-authorized product capability discovery. The current evidence ledger records twelve bounded read-only tools across academic, admissions, learning, enrolment and library domains, plus one narrow approval-gated draft assignment action.

**Not yet accepted as complete:** all ten domain-specific end-to-end workflows; sufficient live domain connectors and source provenance; authenticated MAC AI configuration revision API; real secret-manager adapter and rotation; provider routing/health/failover and tenant quotas; durable multi-step plans; secure multimodal ingestion; independent product evaluations; operational dashboards/alerts/kill switch; live replica-set and deployed-provider acceptance; institutional owner sign-off.

Process `ULMS_AGENT_*` configuration is an authoritative server-side source when supplied and must fail closed when partial or invalid. This does not substitute for the MAC-managed configuration and secret lifecycle.

## Parallel workstreams

Run these tracks concurrently, with explicit dependency and security gates:

1. Whole-ecosystem frontend shell, dashboard, navigation, responsive layouts and approved visual parity.
2. 91-module catalogue, per-module UI/API coverage and acceptance traceability.
3. Academic administration: organization, programme, curriculum, courses, terms, timetable and enrolment.
4. Learning operations: course spaces, content, assignments, assessment, attendance and collaboration.
5. Grades and records: grade entry, moderation, publication, transcripts and student self-service.
6. Admissions and learner lifecycle: intake, applicant evidence, decisions by authorized staff and student provisioning.
7. People: student, staff and faculty profiles, responsibilities, assignments and records.
8. Finance: fees, ledgers, payment events, receipts, awards, refunds and reconciliation.
9. Library: catalogue, holdings, digital resources, circulation, reservations and fines.
10. Communications: audiences, templates, notifications, preferences and delivery evidence.
11. Identity/security: OIDC, sessions, MFA, RBAC/ABAC, privileged access, audit and secrets.
12. MongoDB platform: replica-set transactions, tenant collections, indexes, migrations, outbox/inbox and recovery.
13. MAC/MAD: tenant lifecycle, configuration registry, demo-data governance, hosting orchestration, deployment and operations.
14. ULMS AI: ten product workflows, gateway, connectors, worker orchestration, approvals, memory, evaluations and safe UX.
15. PWA/offline/device: IndexedDB, service workers, synchronization, conflict handling and device SDK.
16. Integrations/developer ecosystem: adapters, webhooks, durable events, APIs, SDKs, observability and deployment.

## Mandatory acceptance contract

A module or AI product is **Verified** only when its exact candidate commit passes relevant build/type/lint/test checks; authenticated UI-to-API workflows; tenant-isolation negative tests; role/attribute authorization; MongoDB replica-set transaction and migration tests where applicable; audit/outbox integrity; accessible responsive browser journeys; security/privacy and failure-path tests; deployment and operational checks; and documented acceptance by the accountable institutional owner.

Provider configured is not provider reachable. A route is not a complete workflow. A demo fixture is not production data. An approval record is not an executed action. A CI pass is not live acceptance.

## Immediate execution priorities

1. Close the highest-risk shared dependency gaps in trusted tenant/actor context, identity, authorization, migrations, transaction/outbox and audit.
2. Implement the authenticated MAC configuration revision lifecycle with optimistic concurrency, independent production approval, transactional audit/outbox and secret references; resolve secrets only inside an authorized server-side provider boundary.
3. Expand AI tools and domain connectors from verified module APIs, starting with complete product workflows and evidence/citation provenance. Preserve human authority for admissions, grading, assessment publication, progression, finance and institutional decisions.
4. Convert frontend routes and scaffolds into complete role-aware workflows with loading, empty, unavailable, error, retry, cancellation, confirmation and accessibility states.
5. Advance remaining partial/planned modules in parallel; never mark a module complete from visual presence alone.
6. Keep the recovered repository synchronized through architecture-aware parity changes and separate CI evidence; do not blindly copy files across incompatible application layouts.
7. Run exact-head CI and acceptance after every coherent change set. Merge only eligible changes whose required checks pass; do not bypass protections or fabricate live acceptance.

## Current outcome

This checkpoint records the live baseline and execution contract. It does **not** claim the whole ecosystem, any AI product domain, or all 91 modules are complete. Remaining work stays open until the acceptance evidence above is present.
