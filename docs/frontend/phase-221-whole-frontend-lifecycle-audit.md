# Phase 221 — Whole-frontend lifecycle integration audit

Date: 2026-12-16  
Baseline: `main` after PR #519 merge (`e691b3dbd45f79810ce81c32a4c5eb324ec2697d`).

## Purpose

Record repository-verified frontend/API boundaries so the whole-project frontend programme can prioritize real end-to-end integrations without treating navigation, browser capability detection, mock data, or generic workspace scaffolding as operational completion.

## Verified integrated slices to preserve

### Master Admin Dashboard (MAD)

- `apps/web/src/MadOperationsOverview.tsx` calls `GET /platform/mad/overview` using the active OIDC access token, omits browser credentials, disables caching, validates the response contract, rejects unauthorized/unavailable responses, discards stale asynchronous responses and refreshes only while visible.
- `services/api/src/platform-admin/mad-overview.controller.ts` exposes the platform-scoped read endpoint.
- `services/api/src/platform-admin/mad-overview.service.ts` requires a verified platform-admin identity, recent signed MFA step-up and active `audit.read` grant; reads aggregate metrics transactionally; validates aggregate integrity; and appends integrity-protected audit evidence.
- The current payload covers active platform grants, pending demo-data approvals, active tenant memberships, demo dataset lifecycle counts and platform-admin action outcomes over the preceding 24 hours.
- Preserve the strict separation: MAD is read-only; privileged changes remain in MAC. Do not fabricate service health, utilization, finance or alert metrics. Add those only when authoritative, permission-scoped and auditable source contracts exist.

### Device and offline browser capability reporting

- `apps/web/src/DeviceWorkspace.tsx` reports live browser online/offline state, install/display-mode state, service-worker registration, browser storage estimate and confirmed persistent-storage state.
- It explicitly does not claim trusted-device enrollment, encrypted academic-record caching, durable synchronization, conflict resolution or revocation handling.
- These are not cosmetic omissions: the backend/device policy, identity binding, tenant/user cache isolation, idempotent sync, server-authoritative conflict handling and audit lifecycle must exist before the frontend can enable protected offline mutations.

### Admissions lifecycle boundary

- PR #519 makes clear that recording an accepted decision does not provision a student identity, tenant membership, student record or enrolment.
- The admissions-to-student handoff remains an unimplemented server-side lifecycle transition; do not expose a frontend success action until a secure idempotent backend command and its reconciliation behavior exist.

## Confirmed whole-frontend gaps

### Global Activity

- `apps/web/src/App.tsx` renders a static empty state. It is not a user- and tenant-scoped activity feed.
- Required contract: authenticated subject and active-tenant scope; permitted event/read-model projection; cursor pagination; stable ordering; actor/resource redaction; permission rechecks; audit-safe access; stale tenant/session response cancellation.
- Platform-admin audit history is not a substitute for a personal or tenant activity feed. Do not read MongoDB outbox collections directly from the browser.

### Notifications and messaging

- The top-bar notification control currently displays a static “Notification delivery is not connected” notice.
- Required lifecycle: notification inbox/read/unread state, user preferences and consent, tenant-scoped templates, channel/provider configuration, durable dispatch, retry/backoff, dead-letter and replay governance, delivery receipts, suppression/unsubscribe rules, authorization and auditable administrative controls.
- The UI must not show a notification as delivered merely because an event was written to an outbox.

### Generic domain workspace routes

- `apps/web/src/DomainWorkspace.tsx` is used as the fallback for routes without a dedicated operational workspace. It communicates intended scope and governance but does not itself implement the domain transaction.
- Dedicated slices already exist for selected academic calendar/policy/term dependency, organization hierarchy, course offering, curriculum, enrolment, admissions, learning, gradebook, student results/enrolment, institutional resources, MAC and MAD areas.
- Every remaining route must be reconciled to its module IDs, API/OpenAPI operations, backend owner, permission model, tenant context, audit events, loading/empty/error states, mutation lifecycle, integration tests and documentation.
- A navigation card or generic workflow description is not evidence that a module is operational.

## Acceptance gates for each new vertical slice

1. A dedicated frontend workflow uses the canonical authenticated API client and active tenant context; no sample or fabricated production records.
2. Backend authorization checks subject, tenant, role/attribute policy and resource ownership on every operation.
3. Mutations validate input, enforce idempotency/concurrency rules where relevant, and persist domain state plus durable event/audit evidence transactionally.
4. UI handles loading, empty, unauthorized, unavailable, conflict, validation, retry and success states without stale cross-tenant/session data.
5. Tests cover component/contract behavior, HTTP integration, MongoDB replica-set transactions, tenant isolation, authorization denial, audit evidence and retry/concurrency.
6. OpenAPI, module acceptance criteria, coverage matrix and operational documentation are synchronized.
7. Production deployment is only marked verified after authenticated live-environment acceptance across frontend, API, identity provider, workers, MongoDB and integrations.

## Priority order

1. Complete secure admissions-to-student identity/membership handoff.
2. Implement authenticated tenant/subject-scoped Activity and Notifications read/delivery lifecycles.
3. Implement trusted-device enrollment and policy-governed offline synchronization.
4. Continue route-by-route replacement of generic workspace shells with API-backed domain workflows, preserving existing interface direction and MAC/MAD governance.
5. Reconcile all 91 catalogue entries against executable acceptance evidence; do not infer completion from component existence or navigation reachability.

## Deployment evidence boundary

A successful frontend build or static hosting smoke test is not a live authenticated ecosystem deployment. Full lifecycle verification requires configured production OIDC issuer/client, tenant memberships and grants, deployed API and workers, MongoDB replica-set transaction readiness, provider credentials, secure environment configuration, authenticated browser/API acceptance and observable operational health. No such end-to-end live deployment is asserted by this audit.
## Evidence amendment — 16 December 2026, after the Phase 221 baseline

The original audit above is a dated baseline and its Activity and admissions statements have been superseded by subsequent merged commits. Preserve the historical findings, but use this amendment as the current status:

### Authenticated Activity base slice delivered

- `GET /activity/me?limit=25` returns a bounded projection for the verified authenticated subject in the active tenant.
- Transactional outbox appends write a minimal activity projection in the same MongoDB transaction; migration `0039-tenant-activity-events.ts` creates tenant/subject timeline and unique-event indexes.
- `AuthenticatedActivityWorkspace` is mounted in the primary Activity view and validates, loads and refreshes the authenticated feed. It reports unavailable states rather than fabricating a successful empty feed.
- The projection excludes event payloads, credentials and platform-admin audit records. A user's own activity is not gated by a separate `activity.read` permission; the workspace's unavailable guidance has been corrected accordingly.
- The base implementation and tests are on `main` at commit `653abe4a07d8905642810769218f140ae1ab5459`; the workspace guidance correction is at `533e9c31a8e46b32b1a08b5df6d41c076b796d10`.
- Still outstanding: cursor pagination, stale-request cancellation on tenant/session changes, historical backfill and retention policy, authenticated browser acceptance, and explicit cross-subject/cross-tenant denial acceptance.

### Admissions provisioning boundary updated

The accepted-applicant student-record/identity-link provisioning operation was merged in commit `dd275f717f9d0614b38542cf62ddecb1147a9d70`. It is separately authorized and idempotent, requires an existing active student membership and active programme, and transactionally creates the tenant student record, identity link and outbox event. It does not create an identity-provider account, grant membership/roles, or enrol the student in courses. Those remain release gates.

### Remaining lifecycle blockers

Provider-backed notifications/inbox and trusted-device/offline synchronization remain incomplete. Generic workspace routes remain scope surfaces unless their domain workflows have dedicated authenticated APIs, authorization, tenant-safe persistence, audit, tests and live acceptance. CI success is not a substitute for live authenticated deployment acceptance.

## Evidence amendment — 16 December 2026 (after PR #537)

- **Authenticated Activity:** the earlier baseline statement that the global Activity tab is a static empty state is superseded. The current implementation mounts `AuthenticatedActivityWorkspace` and reads `GET /activity/me?limit=25` through the canonical authenticated client. The current feed is a bounded tenant/subject-scoped projection; cursor pagination, stale-request cancellation on tenant/session changes, historical backfill/retention, and authenticated browser acceptance remain open gates.
- **Admissions provisioning:** the earlier baseline statement that no student-provisioning operation exists is superseded by the merged accepted-applicant student-record/identity-link provisioning slice documented in `whole-project-frontend-91-module-operationalization-map.md`. This operation requires an existing active student membership and does not create an IdP account, grant membership/roles, or enrol the student. The end-to-end handoff remains incomplete.
- **Session expiry:** PR #537 was squash-merged as `adde66f59c1c0a2e50df70e2f05afeda3b79c605`. The shared frontend API client now distinguishes HTTP 401 session expiry from HTTP 403 authorization denial. A 401 clears the local bearer session and active tenant context and runs authenticated workspace cleanup before prompting sign-in; a 403 preserves the session. Focused classifier and application regression tests were added. Exact-head ULMS CI (including frozen-lockfile install, replica-set setup, typecheck, workspace build and tests), CodeQL, Dependency Review and Repository Governance all passed. This is a frontend session lifecycle correction, not proof of live OIDC/session-revocation acceptance.

The original findings above remain valid as historical baseline observations; the amendments are the current state and must be used for present-day status reporting.
