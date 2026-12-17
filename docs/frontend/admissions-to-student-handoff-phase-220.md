# Admissions-to-student handoff boundary — Phase 220

**Status:** Capability boundary disclosed; end-to-end handoff not implemented.

## Verified current behavior

- Admissions acceptance records a reasoned decision and a transactional `admissions.application.decision.recorded` outbox event.
- The decision path does not create a student resource, provision an identity-provider account, grant student tenant membership or create a student identity link.
- Authenticated student self-enrolment requires an active tenant membership with the `student` role and exactly one valid active tenant-scoped student identity link.
- The Admissions frontend now states this boundary so an accepted application is not mistaken for an active student account.

## Required implementation before the lifecycle can be called complete

1. Define a privileged, reasoned, idempotent admissions handoff command and a least-privilege permission contract.
2. Define secure applicant identity verification and identity-provider account provisioning or account-linking behavior. Do not expose raw subject identifiers in applicant-facing responses.
3. Create or reconcile the tenant student resource and active student membership, and link the verified identity to exactly one student record.
4. Couple database state, immutable audit evidence and outbox events transactionally; define retry, compensation and reconciliation behavior for identity-provider failures.
5. Enforce tenant isolation, duplicate/concurrency protection, eligibility, accepted-decision state and programme assignment.
6. Add real MongoDB replica-set race/rollback tests, authenticated HTTP integration tests, and browser E2E covering accepted applicant → verified student identity → enrolment-ready student → self-service registration.
7. Expose the operation in the reviewer workspace only after the server contract and authorization are available; show authoritative handoff status and safe retry/reconciliation outcomes.

**Acceptance rule:** an accepted admissions decision alone is not student provisioning or enrolment. ACA-006 remains In progress until the complete authenticated lifecycle passes its acceptance tests.


## Evidence amendment — 16 December 2026

The accepted-applicant provisioning slice has since been implemented and merged to `main` (see the verified details in `whole-project-frontend-91-module-operationalization-map.md`). It creates/reconciles the tenant student record and active student identity link only when the applicant already has an active student tenant membership, using an authorized, version-checked, transactional operation with idempotent retry behavior and audit/outbox evidence.

This supersedes the earlier statement that no provisioning operation exists. The original boundary remains: the operation does **not** create/link an identity-provider account, grant tenant membership or student roles, or create course enrolments. Consequently ACA-006 and the complete accepted-applicant → authenticated student → enrolment lifecycle remain incomplete until identity onboarding, membership provisioning and enrolment acceptance are integrated and tested end to end.
