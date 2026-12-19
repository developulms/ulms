# ULMS Workstream 05 — Admissions execution record

**Scope:** Tenant-scoped intake configuration, applicant self-service, application/document review, eligibility, reviewer decisions, offers and audited/idempotent admissions-to-student/identity/membership handoff.

## Existing implementation in this repository

- The Admissions workspace is integrated into the main React application and workspace navigation.
- Applicant self-service and reviewer-facing intake/application views use validated API contracts and tenant-scoped API routes.
- Intake creation and open/close lifecycle enforce configured application windows, active programme references, unique intake codes and optimistic concurrency.
- Application submission derives the applicant identity from the verified tenant context, evaluates configured eligibility criteria and rejects duplicate applicant/intake submissions.
- Review start and reasoned accept/reject decisions enforce lifecycle transitions, prevent self-review/self-decision and record transactional events.
- Applicants can inspect only their own applications and withdraw pending applications with a bounded reason.
- Accepted-applicant provisioning requires a pre-existing active student-role membership, verifies identity links, creates the student registry resource and identity link transactionally, and rejects ambiguous or cross-programme links.
- Strict MongoDB migrations define tenant-scoped admissions collections and indexes; admissions mutations write durable transactional outbox events through the shared outbox infrastructure.
- Frontend contract/input tests, API validation/service/provisioning tests and an HTTP integration test are present.

## Remaining acceptance gates

Workstream 05 remains **IN PROGRESS** until:

1. Verify complete applicant, reviewer and registrar browser journeys, including document upload/review evidence and offer issuance/acceptance/decline/expiry.
2. Verify all admissions permissions and ABAC conditions against real tenant memberships, resource ownership and cross-tenant negative tests.
3. Verify MongoDB replica-set transaction rollback, concurrent submission/review/decision races, idempotent provisioning and outbox delivery/retry/recovery.
4. Verify the admissions-to-student handoff against the complete identity, tenant membership and student-record lifecycle, including provisioning and revocation/recovery.
5. Verify accessible UI behavior and a live authenticated tenant deployment; refresh the 91-module live-acceptance register with exact evidence.

The original repository has a different `apps/api` architecture and institutional-resource schema. The matching port is tracked separately in its Workstream 05 parity PR and is not considered delivered until its own exact-head checks pass and it is merged.


## Cross-repository parity evidence

The original repository's corresponding implementation was merged in [PR #275](https://github.com/helloinnovators4/ulms/pull/275), merge commit `d84f7b91ae51d6e39fc56c3a375ad983e93f19e2`. Exact PR head `0d3c1a413f614fdae56e34ffefc948a58408526f` passed workspace documentation, lint, typecheck, 464 API tests, production build/PWA verification, MongoDB three-member replica-set transaction acceptance, CodeQL, dependency audit and canonical-register checks. The original repository uses an adapted `apps/api` implementation and resource schema; its remaining policy, delivery-worker and live acceptance gates are tracked in the companion record.
