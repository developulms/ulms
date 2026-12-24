# ULMS staging activation readiness

Status: implementation guidance; not a deployment record.

This document is the operational gate for bringing the University Learning Management System (ULMS) into a real staging environment. ULMS is a connected university ecosystem, not only a course-delivery LMS.

## Safety invariants
- Staging and production use separate accounts/projects, databases, credentials, identity clients, storage buckets, queues and domains.
- Production credentials must never be available to staging workers.
- No secret values belong in Git, issue comments, CI logs, frontend bundles, VITE_* variables or deployment artifacts.
- Every privileged MAC operation is tenant-scoped, idempotent, audited, fenced by a monotonically increasing lease token and bounded by an execution deadline.
- A worker may mutate provider resources only after provider identity, account, environment, capability and resource ownership have been verified.
- Provider discovery and topology selection are advisory until a sandbox adapter has passed certification.
- Staging deployment must not silently promote to production.
- Failed verification leaves the environment in a failed/held state; rollback is explicit, idempotent and audited.

## Staging topology requirements
The minimum viable staging topology contains:
1. Static web frontend served over HTTPS.
2. API service with readiness and liveness endpoints.
3. MongoDB replica set or managed equivalent supporting the transaction semantics required by the application.
4. Dedicated persistent MAC worker service using a least-privilege worker database identity.
5. Separate queue/operation persistence and append-only audit records.
6. Secret manager with workload identity or short-lived scoped access.
7. OIDC test tenant/client, separate from institutional production identity.
8. Object storage for uploads and backup artifacts.
9. Centralized structured logs, metrics, alerting and an uptime/health probe.
10. Encrypted backups with a documented restore test.

Do not choose a provider solely from a catalogue entry. Discover the actual account's region, quota, service plan, networking, identity, database, worker, storage, backup and monitoring capabilities. Reject any topology with an uncovered mandatory component.

## MAC worker acceptance contract
Before enabling provider mutations, demonstrate all of the following in automated tests:
- Atomic claim under concurrent workers: one operation has at most one active lease.
- Lease renewal is accepted only from the current worker with the current fencing token and an unexpired lease.
- Expired lease reclamation increments the fencing token; stale workers cannot commit state or provider results.
- Every state transition checks tenant, operation version, legal transition and fencing context.
- Duplicate submissions with the same tenant-scoped idempotency key and identical intent return the original operation; conflicting intent is rejected.
- Cancellation is checked before each irreversible step and between bounded provider calls.
- Retry policy distinguishes transient, permanent and unknown outcomes; unknown outcomes are reconciled before retry.
- Dead-letter/held operations preserve diagnostic context without storing secrets.
- Worker restart recovers in-flight operations safely and reconciles external side effects before continuing.
- Audit failure prevents privileged execution from proceeding.
- Rollback is idempotent, bounded, auditable and never deletes resources not owned by the operation.

## Credential broker and provider adapter certification
Each provider adapter must pass a sandbox-only certification suite:
- Verify account and tenant binding before use.
- Verify environment binding and reject production credentials in staging.
- Resolve secrets just-in-time from the approved secret manager; never return them in API responses or logs.
- Enforce least-privilege scopes and short-lived credentials.
- Validate region, quotas, plan limits, resource support and required APIs.
- Support dry-run/plan output and resource ownership tags/labels.
- Apply idempotency keys or provider-side reconciliation where available.
- Redact provider errors and request metadata before audit/log persistence.
- Demonstrate timeout, rate-limit, partial-failure and retry behavior.
- Demonstrate cleanup of sandbox resources and prove cleanup is scoped to resources created by the test.

A provider is not certified merely because its name appears in the capability catalogue.

## Required environment bindings (names only; values belong in secret manager)
### API
- MONGODB_URI
- MONGODB_DATABASE
- OIDC_ISSUER
- OIDC_AUDIENCE
- OIDC_JWKS_URI
- CORS_ALLOWED_ORIGINS

### Dedicated worker
- SYSTEM_WORKER_CREDENTIAL
- AGENT_WORKER_MONGODB_URI
- SYSTEM_WORKER_MONGODB_URI
- SYSTEM_WORKER_ISSUER
- SYSTEM_WORKER_AUDIENCE
- SYSTEM_WORKER_JWKS_URI

### MAC credential broker
- MAC_SECRET_RESOLVER implementation binding
- Provider sandbox account references
- Tenant-scoped vault references (reference identifiers only)

The exact names must be reconciled with the deployed application configuration before provisioning. Never commit environment files containing values.

## Deployment sequence
1. Build immutable frontend, API and worker artifacts from one reviewed commit.
2. Generate a deployment plan and record provider/account/region/capability evidence.
3. Validate tenant and environment boundaries, network policy and secret references.
4. Provision database, API, worker, frontend, queue, object storage and observability in staging.
5. Apply migrations using a dedicated migration identity; verify migration state.
6. Configure test OIDC and non-production integration endpoints.
7. Start API and worker; require readiness checks before traffic.
8. Run smoke tests, then role-based end-to-end suites.
9. Exercise backup and restore, worker restart, lease expiry, retry and rollback scenarios.
10. Hold staging for institutional acceptance; never promote automatically.

## End-to-end acceptance matrix
| Persona | Critical workflow | Evidence required |
|---|---|---|
| Student | Sign in, profile, enrolment, course access, timetable, assignment submission, assessment/results | Automated browser/API trace and persisted state assertions |
| Lecturer | Sign in, course management, learning materials, attendance, assignments, marking and feedback | Role authorization tests and persisted workflow assertions |
| Administrator | User/role provisioning, academic structure, course allocation, reporting and audit review | RBAC/ABAC negative tests and audit evidence |
| University operations | Tenant configuration, identity integration, integrations, backups, monitoring and recovery | Integration contract tests, restore report and alert evidence |

Every workflow must include positive, unauthorized, cross-tenant, validation-error and recovery cases. A green frontend-only test suite is not full-system acceptance.

## Release gates
### Staging may be called activated only when
- API, database, persistent worker and frontend are deployed and independently healthy.
- OIDC and required integrations work against non-production endpoints.
- Provider adapters pass sandbox certification.
- Security, tenant isolation, backup/restore and recovery tests pass.
- All mandatory persona workflows pass end-to-end.
- Deployment and rollback evidence is attached to the release record.

### Production readiness requires additional evidence
- Institutional identity and data-protection requirements are confirmed.
- Production secrets and least-privilege identities are configured by their owners.
- Capacity, availability, disaster recovery, monitoring and incident response are reviewed.
- Data migration and rollback plans are rehearsed.
- An authorized institutional release owner records production approval.

## Current known limitations
This document does not claim that infrastructure has been provisioned, credentials connected, adapters certified, tests passed or deployment completed. Those states must be backed by live provider and CI evidence. WordPress.com hosting is a public information portal and must not be treated as the ULMS API/database/worker platform.