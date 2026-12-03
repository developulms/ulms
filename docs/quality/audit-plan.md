# ULMS holistic audit plan

## Audit scope

Audit architecture conformance; tenant isolation across APIs, jobs, events, reports and exports; identity and privileged access; business integrity and idempotency; API contracts; frontend accessibility, responsiveness and approved-interface conformance; offline behavior; integrations; observability, backup, restore and deployment; documentation traceability; CI and dependency/security controls.

Every finding records severity, affected component, evidence/reproduction, impact, remediation, owner, verification and status. Close only after a fix is verified. Unknown behavior is reported as unknown, not assumed safe.

## Current repository baseline

This repository contains product implementation foundations and automated tests. It is not an empty repository. The current code includes a React/Vite interface foundation; a NestJS/Fastify API; tenant-context and tenant-scoped MongoDB primitives; fail-closed authentication and authorization foundations; versioned migrations; a replica-set transaction boundary; transactional outbox components; and initial academic organization/calendar APIs.

The current implementation is a development foundation, not a production-ready university platform. Code presence, scaffolding or a passing isolated test does not establish complete product-module delivery or production readiness.

See the dated evidence register in [2026-12-03 repository audit](2026-12-03-repository-audit.md).

## Audit execution status

- Repository and architecture documentation: present; reconciliation is ongoing.
- Workspace CI: configured; current-main checks must complete before the current baseline is declared verified.
- Tenant isolation: scoped repository and context primitives plus focused tests are present; full domain-repository adoption and end-to-end cross-tenant verification remain outstanding.
- Identity and authorization: fail-closed resolver boundary, authentication guard, route RBAC and service ABAC foundations are present; production identity provider, session lifecycle, MFA workflows and complete audit pipeline remain outstanding.
- MongoDB: official driver connection lifecycle, migration runner, tenant registry/outbox/academic migrations and replica-set transaction boundary are present; live replica-set integration and production backup/restore validation remain outstanding.
- Durable events: transactional writer, lease/retry/dead-letter dispatcher and schema migration are present; production transport, scheduled worker, consumer implementation and replay operations remain outstanding.
- Academic domains: organization hierarchy and calendar/term APIs are in progress; remaining academic and learning workflows are not complete.
- Frontend/PWA: approved-direction workspace foundation is present; complete domain workflows, accessibility acceptance and durable offline synchronization remain outstanding.
- Operations: production deployment, observability, backup/restore, disaster recovery and operational runbooks remain outstanding.
- Module accounting: catalog v0.1.0 contains 91 atomic modules; 6 in progress, 85 planned/not started, 0 fully implemented, 0 verified and 91 remaining including in-progress work.

## Evidence and closure rules

Use current GitHub commit SHAs, workflow/check results, test output and reviewed implementation as evidence. A queued or in-progress check is not a pass. A failed required check blocks merge. A documentation claim must match the code and workflow state at the same repository revision.

Unknown behavior is recorded as unknown. No production deployment, production database migration, identity-provider configuration or external integration is inferred from source scaffolding.
