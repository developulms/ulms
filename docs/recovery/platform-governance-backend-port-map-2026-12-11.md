# Recovered platform-governance backend port map

**Date:** 2026-12-11  
**Target:** `developulms/ulms`  
**Source:** recovered `helloinnovators4/ulms` default-branch source tree  
**Status:** evidence-led migration plan with tenant fixture consumption merged in PR #348 and the audited grant inventory merged in PR #349. A bounded, step-up-protected platform audit read/export slice is under CI on `feat/mac-audit-read-20261213`; none of these slices represents full MAC/MAD completion.

## Executive finding

The recovered repository contains a substantial MAC/MAD backend implementation, but it lives under `apps/api/src` and is wired through a monolithic NestJS `AppModule`. The current target API lives under `services/api/src` and is organized into separate authentication, tenancy, authorization, database, events, academic and system-worker domains. The target `AppModule` registers the merged tenant demo-fixture consumer and platform-admin module. The grant-inventory read slice is merged; the audit read/export controller and services are being added on the current feature branch. Broader MAC/MAD administrator APIs and dashboard controllers remain incomplete.

This is an architectural port, not a safe file-copy operation. The recovered API imports its own OIDC guard, tenant request context, Mongo database service and audit/authorization services. The target has different authentication, tenant-context and Mongo abstractions. Porting recovered controllers before adapting those trust boundaries would create a second identity/session owner and risk bypassing the target's immutable tenant context.

## Verified source-to-target differences

| Concern | Recovered source | Current target | Port requirement |
|---|---|---|---|
| API root | `apps/api/src` | `services/api/src` | Translate modules and providers to target domain boundaries |
| API composition | Single `AppModule` registers security, platform, dashboard and Gradebook providers | Modular `AppModule` imports Mongo, authentication, tenant context, migrations, outbox, academic and academic-organization modules | Add a dedicated platform-governance module and import it only after dependencies are adapted |
| Authentication | `OidcAuthenticationGuard`, OIDC JWT verification, OIDC claim step-up | `AuthenticationGuard` resolves a trusted principal through `TRUSTED_CREDENTIAL_RESOLVER` | Extend the existing trusted principal/session model; do not install a parallel OIDC guard |
| Tenant context | `TenantRequestContext`, `TenantContextGuard`, recovered membership services | `TenantContextModule`, immutable principal snapshot, tenant-context guard/interceptor and tenant collection boundary | Use target tenant-context services and enforce platform-vs-tenant scope explicitly |
| Persistence | `MongoDatabaseService` methods and recovered migrations | `MongoModule`, native Mongo service, migration runner and target migration history | Reimplement persistence using target Mongo service, collection conventions, transactions and migrations |
| Authorization | Recovered platform-admin grants, approvals, operation policies and audit | Target authorization and system-worker foundations; merged platform-admin module provides audited grant inventory, with audit read/export under implementation | Map actions to target authorization policy and trusted actor contracts |
| Web integration | Recovered MAC/MAD components call `/api/platform/mac/*` and `/api/platform/mad/overview` | Target `App.tsx` already mounts dedicated MAC demo-data, authorization-policy, platform-audit, environment and MAD operations components using the shared authenticated session | Complete and verify the corresponding target API endpoints; the UI components alone do not prove backend integration |

## Recovered backend capability inventory

The recovered source tree contains the following concrete implementation families under `apps/api/src/security/`:

- Platform administrator authorization: `platform-admin-authorization.guard.ts`, `platform-admin-authorization.service.ts`, `platform-admin-authorization.types.ts`.
- Independent approvals and grants: `platform-admin-approval.service.ts`, `platform-admin-grant.service.ts`, `platform-admin-grant-inventory.service.ts`.
- Demo-data governance: `mac-demo-data.controller.ts`, `platform-demo-data.service.ts`, `platform-demo-data.types.ts`, `platform-demo-data-fixtures.ts`.
- Authorization policy management: `mac-authorization-policy.controller.ts`, `platform-authorization-policy.service.ts`, `authorization-policy-provider.spec.ts`.
- Platform audit: `platform-audit-event.service.ts`, `platform-audit-event.types.ts`, `platform-audit-read.controller.ts`, `platform-audit-read.service.ts`, `platform-audit-event-integrity.ts`.
- MAD read-only operations: `master-admin-dashboard.controller.ts`, `master-admin-dashboard.service.ts`.
- Tenant fixture consumption: `tenant-demo-fixture.controller.ts`, `tenant-demo-fixture.service.ts`, `tenant-authorization-target-loader.ts`.

The recovered tree also contains dedicated migration and test pairs for platform audit, platform-admin authorization, grant lifecycle/inventory, approval audit coupling, demo-data governance, tenant authorization policies and related integrity controls. These migrations must be reviewed and translated into the target's ordered migration history; the source migration files must not simply be copied or run against the target database.

## Recovered security invariants to preserve

The recovered Phase 17 specification and service/controller implementation establish these requirements for MAC demo-data governance:

1. Demo records remain isolated in a dedicated platform demo-data collection, never tenant academic collections.
2. Environments are TEST or SANDBOX only; production runtime refuses demo-data management.
3. New datasets start disabled and hidden; availability and visibility are independent.
4. Inventory returns metadata/counts, not fixture contents.
5. High-impact operations require recent MFA and independent approval bound to the exact action and dataset.
6. Requester and approver must be different administrators.
7. Successful mutations and audit evidence are transactionally coupled; audit failure aborts mutation.
8. Removal is allowed only after the dataset is both disabled and hidden.
9. Fixture manifests use synthetic identifiers and restricted attributes; approval binds the complete manifest digest.
10. No automatic startup seeding or production demo-data seeding is permitted.

These invariants are port acceptance criteria, not evidence that the target currently implements them. The merged tenant fixture consumer enforces TEST/SANDBOX-only retrieval, enabled-and-visible filtering, safe synthetic manifest validation, tenant-context authorization and transactional outbox evidence. The grant-inventory slice requires signed recent MFA claims plus an active platform grant and transactionally couples its read decision to an append-only audit record; it does not implement grant mutations, independent approvals or MAC dataset administration.

## Ordered implementation gates

### Gate 1 — shared platform security contracts
- Define a platform-administrator principal derived only from the target's trusted authentication resolver.
- Define explicit platform scope separately from tenant scope; never accept a client-supplied tenant ID as proof of platform authority.
- Add immutable actor/authorization context, permission evaluation, recent-MFA/step-up semantics and denial audit contracts.
- Add system-worker identities only for bounded internal jobs, with explicit issuer, audience, permissions, expiry and audit attribution.

### Gate 2 — transactional platform audit and approvals
- Port append-only platform audit event types and integrity verification into target Mongo abstractions.
- Implement approval request, independent decision, exact-operation binding, one-time consumption and transactional coupling.
- Add replica-set integration tests for approval state transitions, audit failure rollback, duplicate/replay rejection and concurrent decisions.

### Gate 3 — MAC APIs in small slices
1. Read-only grant/approval inventory with pagination and redaction.
2. MAC authorization policy read/update with versioning and immutable audit.
3. Demo-data inventory and standard synthetic fixture manifest.
4. Demo-data approval request/decision.
5. Approved create, enable/disable, hide/unhide and guarded removal.
6. Bounded audit read/export with correlation and redaction.
7. Tenant fixture consumption endpoint (merged in PR #348).
8. Bounded grant inventory read endpoint (merged in PR #349 after typecheck, build, tests, replica-set integration, CodeQL, dependency review and governance passed).
9. Bounded audit read/export endpoints (implemented on `feat/mac-audit-read-20261213`; pending CI and review).

Each slice must include controller/service/persistence tests, tenant/platform scope tests, authorization-denial tests, transaction rollback tests and API documentation.

### Gate 4 — MAD read-only aggregates
- Build aggregates only from verified platform grant, approval, demo-data and audit collections.
- Include generated-at timestamp, source coverage, freshness and stale/unavailable states.
- Keep MAD read-only and prevent personal identifiers or fixture records from appearing in dashboard responses.
- Never substitute hard-coded/demo counts for operational telemetry.

### Gate 5 — frontend integration
- Adapt recovered components to the target's single authenticated session and API client.
- Do not let components own or persist bearer credentials.
- Mount MAC and MAD routes only after their corresponding API capabilities pass authorization and integration tests.
- Add loading, empty, stale, unavailable, unauthorized, forbidden, validation, retry and success coverage; verify keyboard accessibility and responsive layouts.

## Current acceptance status

- The target web app already mounts dedicated MAC demo-data, authorization-policy, audit and MAD operations components. These call `/platform/mac/demo-data`, `/platform/mac/authorization-policies`, `/platform/mac/audit/events` and `/platform/mad/overview`; the corresponding backend APIs remain unimplemented in the target except for the grant-inventory slice in this PR. The MAC environment screen explicitly remains a non-operational workflow placeholder until its control-plane and Vercel APIs exist.
- Target API `AppModule` registers the tenant demo-fixture module merged in PR #348; the endpoint requires `demo_data.consume`, uses immutable verified tenant context, reads only enabled/visible TEST/SANDBOX manifests, rejects production consumption, validates synthetic-only attributes and appends success/denial evidence to the transactional outbox. CI, CodeQL, governance, dependency review, build and test workflow passed before merge.
- The merged PR #349 adds a read-only MAC grant inventory endpoint requiring signed recent MFA step-up and an active `platform.grant.manage` grant; successful and denied authorization outcomes are coupled to platform audit writes in a MongoDB transaction. All five required checks passed on its exact head before merge.
- The current `feat/mac-audit-read-20261213` branch adds bounded audit event read/export endpoints with separate `audit.read` and `audit.export` grants, signed recent MFA, 90-day API date-range bounds, cursor pagination, projection-based field allowlisting and transactional audit evidence for success and denial. Each returned event carries a verified/unverified integrity status; legacy events without a supported hash are not presented as verified. The mounted MAC audit console consumes the cursor response, explicitly labels legacy/unverified events and exposes a separate-grant export action capped at 500 events per request. The branch is not yet CI-verified.
- MAC dataset administration, grant/approval lifecycle mutations, independent platform-admin approval endpoints and MAD telemetry remain unimplemented in the target API. Audit read/export is under implementation on the current feature branch.
- MAC/MAD frontend components are already present and routed in the target web app; complete API integration, backend response contracts and end-to-end acceptance remain outstanding.
- Recovered backend services/controllers/migrations are not yet ported wholesale; target-native slices now include tenant fixture consumption and audited grant inventory; audit read/export is being adapted separately.
- The canonical 91-module catalogue currently records 11 In progress, 80 Planned, 0 fully implemented and 0 verified. Earlier 7/84 figures are historical and superseded.

## Verification boundary

This document records repository-tree and source-file inspection plus implementation status on the named branches. The tenant fixture endpoint passed CI and replica-set workflow and was merged in PR #348. Grant inventory passed typecheck, build, tests, replica-set integration, CodeQL, dependency review and governance and was merged in PR #349. The audit read/export branch remains pending CI/review. None of these slices claims production readiness or completion of MAC/MAD. Each implementation gate must be verified independently before its status is advanced.
