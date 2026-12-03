# ULMS holistic audit plan

## Audit scope

Audit architecture conformance; tenant isolation across APIs, jobs, events, reports and exports; identity and privileged access; business integrity and idempotency; API contracts; frontend accessibility, responsiveness and approved-interface conformance; offline behavior; integrations; observability, backup, restore and deployment; documentation traceability; CI and dependency/security controls.

Every finding records severity, affected component, evidence/reproduction, impact, remediation, owner, verification and status. Close only after a fix is verified. Unknown behavior is reported as unknown, not assumed safe.

## Current repository baseline

The repository is no longer empty. It contains a React/Vite interface foundation, NestJS/Fastify API, MongoDB connection and tenant-scoped repository primitives, fail-closed authentication/authorization foundations, versioned migrations, replica-set transaction boundary, transactional outbox components and initial academic organization/calendar APIs.

These are development foundations and in-progress modules, not a production-ready university platform. A passing isolated test or scaffold build does not establish complete module delivery or production readiness.

See the evidence-based [2026-12-03 repository audit](2026-12-03-repository-audit.md) for the current module counts, implementation evidence, CI status, blockers and limitations.

## Audit execution requirements

- Continue reviewing the whole repository and all documentation against the approved architecture and interface.
- Verify tenant isolation across every data access path, including background jobs, events, reporting, exports, search and offline sync.
- Verify identity, role/attribute policies, MFA, privileged access, audit evidence and secret handling.
- Verify MongoDB schema validation, tenant-scoped indexes, migrations, transaction boundaries, outbox delivery and recovery.
- Verify domain workflows, API contracts, UI permissions, accessibility, responsive behavior and offline states.
- Verify integrations, observability, deployment, backups, restore and disaster recovery.
- Keep the module catalog, roadmap, documentation and actual code status synchronized.

No finding is closed solely because code or documentation was added. Require test evidence and record unresolved or unverified behavior explicitly.
