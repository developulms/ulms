# Whole-Ecosystem Lifecycle Release Gates — 16 December 2026

## Purpose
This register keeps the ULMS delivery target at the whole project frontend and ecosystem, not a single workspace or navigation-only demo. A module is complete only when its authenticated lifecycle is connected to authoritative APIs and data services, tenant-safe, auditable, tested, and accepted in a live deployment.

## Repository evidence inspected
- Working repository: `developulms/ulms`, default branch `main`.
- `services/api/src/app.module.ts` wires MongoDB, authentication, tenant context, migrations, outbox, Activity, Academic, AcademicOrganization, Admissions, TenantDemoFixture, PlatformAdmin, and Learning modules.
- `apps/web/src/module-catalog-data.ts` is the canonical 91-record module catalogue. Catalogue presence and roadmap status are not workflow completion.
- `apps/web/src/AdmissionsWorkspace.tsx` is connected to the admissions API for intake, application, review, decision, and withdrawal operations.
- `services/api/src/admissions/admissions.controller.ts` enforces explicit permissions for those operations.
- `services/api/src/admissions/admissions.service.ts` uses tenant-scoped collections and MongoDB transactions, and writes lifecycle events to the transactional outbox.
- `services/api/src/database/migrations/0006-tenant-memberships.ts` defines unique tenant/subject membership identity.
- `services/api/src/database/migrations/0021-enrollment-student-identity-link.ts` adds an explicit student identity reference to enrollment resource records.
- `docs/frontend/phase-221-whole-frontend-lifecycle-audit.md` records additional known frontend and lifecycle limitations. This register supplements, and does not replace, that audit.

## Release-blocking lifecycle gaps

### 1. Admissions → student identity → membership → enrolment
The current admissions UI explicitly warns that an accepted decision does not provision a student. The acceptance decision must remain distinct from student activation.

Required end-to-end operation:
1. An authorized reviewer records an eligible, reasoned acceptance.
2. A durable, idempotent handoff command is created in the same transaction as the decision/outbox event.
3. A privileged, auditable worker reconciles the command with the configured identity provider; no browser-side identity provisioning.
4. A tenant-scoped student resource and active tenant membership are created or linked idempotently.
5. The academic enrolment record is created with the explicit student identity link and required programme/term dependencies.
6. Each stage has retry, duplicate-delivery, conflict, compensation/reconciliation, and audit behavior.
7. The frontend shows separate states for accepted, provisioning, provisioned, enrolled, and blocked/needs intervention. It must never imply activation before authoritative confirmation.

Do not expose a “Create student” success action until the API, worker, provider adapter, tenant authorization, persistence, and integration tests exist.

### 2. Activity
The authenticated Activity base slice is now implemented: `GET /activity/me?limit=25` returns a bounded projection scoped to the verified subject and active tenant; outbox writes project minimal subject activity in the same MongoDB transaction; migration `0039` adds tenant/subject and unique-event indexes; and `AuthenticatedActivityWorkspace` loads and refreshes the feed with response validation and explicit unavailable states. The projection deliberately excludes event payloads and platform audit records. Remaining work: cursor pagination and stable continuation, stale-request cancellation on tenant/session changes, historical event backfill/retention policy, and authenticated browser acceptance including cross-subject and cross-tenant denial. Do not query MongoDB outbox collections directly from the browser or substitute platform-admin audit history for a user's activity feed.

### 3. Notifications
A complete lifecycle requires tenant-scoped inbox/read/unread state, preferences and consent, templates, provider/channel configuration, durable dispatch, retries/backoff, dead-letter governance and replay, receipts, suppression/unsubscribe, authorization, and audited administration. An outbox write alone is not delivery. The frontend must distinguish queued, sent, delivered, failed, and suppressed states only when authoritative provider evidence supports them.

### 4. Device trust and offline synchronization
PWA installability, service-worker registration, online status, and storage estimates are not trusted-device enrollment. Complete the device lifecycle with authenticated enrollment, revocation, protected local data, durable synchronization, conflict resolution, tenant/session invalidation, and server-side audit. Do not cache sensitive academic records offline until encryption, key lifecycle, device trust, and revocation behavior are accepted.

### 5. Whole-catalogue workspace operationalization
For every one of the 91 catalogue modules, maintain a trace from:
- module ID and workstream;
- frontend route and dedicated workspace/component;
- OpenAPI operation and backend owning domain;
- active tenant and subject context;
- permission/RBAC/ABAC decision;
- domain persistence and transactional event;
- integration/provider dependencies;
- audit evidence;
- component, API, replica-set, authorization-denial, concurrency/retry, and tenant-isolation tests;
- loading, empty, unavailable, unauthorized, validation, conflict, retry, and success UI states;
- documentation and live acceptance evidence.

Replace generic descriptive workspace shells with dedicated, API-backed workflows. Do not count navigation coverage or mock/demo interactions as functional completion.

## Cross-cutting acceptance gates
A lifecycle is release-ready only when all gates pass:

1. **Identity:** real authenticated subject, session expiry/revocation, MFA/step-up where required, and no browser-held privileged credentials.
2. **Tenant security:** trusted active-tenant context on every request and worker; cross-tenant positive and negative integration tests.
3. **Authorization:** RBAC and ABAC enforced server-side for every read and mutation; frontend visibility is not an authorization boundary.
4. **Persistence:** MongoDB replica-set transaction tests, schema validation, controlled indexes, concurrency/version checks, and idempotent retries.
5. **Events and workers:** transactional outbox/inbox, durable processing, retry/backoff, poison-message handling, replay governance, and observable worker health.
6. **Frontend:** canonical authenticated API client; stale response cancellation on tenant/session changes; no fabricated production data; accessible responsive states across desktop/mobile/PWA.
7. **Integrations:** configured provider adapters tested against sandbox/acceptance environments; verified callbacks/webhooks and secret rotation.
8. **Operations:** health/readiness, metrics, structured redacted logs, alerting, backup/restore and migration rollback/recovery procedures.
9. **Documentation:** module matrix, OpenAPI, architecture, runbooks, release notes, and roadmap status agree with shipped code.
10. **Live acceptance:** authenticated end-to-end tests across frontend, API, identity provider, workers, MongoDB replica set, and required integrations. A CI pass alone is not live-deployment acceptance.

## Execution order
1. Complete admissions identity-provider onboarding, tenant membership/role grants and subsequent academic enrolment; preserve the separately authorized, idempotent student-record/identity-link provisioning operation already merged.
2. Extend the delivered Activity base slice with cursor pagination, stale tenant/session cancellation, retention/backfill policy and authenticated browser acceptance.
3. Deliver notification inbox and provider-backed dispatch lifecycle.
4. Deliver trusted-device and offline synchronization lifecycle.
5. Replace generic workspace shells in dependency order, preserving the approved ULMS UI design and MAC/MAD governance.
6. Reconcile all 91 modules against actual code and tests; update statuses only from evidence.
7. Run full security, integration, replica-set, PWA, accessibility, and live authenticated acceptance.
8. Deploy only after release gates pass; record the exact deployed commit, environment, test evidence, and rollback reference.

## Current release posture
- Admissions intake/application/review/decision/withdrawal and a separately authorized, idempotent student-record/identity-link provisioning operation are API-backed. Identity-provider account creation, tenant membership/role grants and subsequent course enrolment remain incomplete.
- The authenticated Activity base slice is implemented and CI-verified; cursor pagination, stale tenant/session cancellation, historical backfill/retention and live browser acceptance remain outstanding. Notifications and trusted offline-device lifecycles remain incomplete.
- A 91-module catalogue and route coverage do not mean 91 operational modules.
- The root API module composition is narrower than the full ecosystem catalogue; each additional domain must be wired, authorized, documented, and tested before its frontend workflow can be called operational.
- No live authenticated whole-ecosystem deployment is certified by this register. Certification requires the live acceptance evidence above.

This file is a release-gate register, not a claim that the listed gaps have been implemented.


## Evidence amendment — authenticated session lifecycle

PR #537 was squash-merged to `main` as `adde66f59c1c0a2e50df70e2f05afeda3b79c605`. The shared frontend client now treats HTTP 401 as expired authentication and HTTP 403 as an authorization denial. Session expiry clears the local session and active tenant context, triggers the existing full authenticated-workspace cleanup, and asks the user to sign in again. A forbidden response leaves the session intact. Focused regression tests were added; exact-head CI, CodeQL, Dependency Review and governance passed.

Release acceptance remains responsible for proving real OIDC refresh/revocation, multi-tab expiry, tenant-switch race cancellation, and live authenticated browser/API behavior. This patch must not be interpreted as a complete production session lifecycle.
