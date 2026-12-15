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
