# MAD API readiness and authenticated aggregate — status reconciliation

## Earlier finding

The original Phase 201 finding recorded that the frontend endpoint returned 404 because the backend did not yet register a MAD overview route. That finding is superseded by the current main-branch implementation and must not be used as the current status.

## Current implementation verified on main

The current API registers `MadOverviewController` at `GET /platform/mad/overview`:

- `services/api/src/platform-admin/mad-overview.controller.ts` declares the route and no-store response headers.
- `services/api/src/platform-admin/platform-admin.module.ts` registers the controller, service and repository.
- `services/api/src/app.module.ts` imports `PlatformAdminModule`.
- `MadOverviewService` requires a verified platform-admin principal, recent signed MFA step-up and an active `audit.read` grant.
- The service reads bounded aggregate counts, validates their integrity, and writes integrity-hashed audit evidence in the MongoDB transaction. It fails closed if authorization, aggregation or audit persistence cannot be verified.
- `apps/web/src/MadOperationsOverview.tsx` calls the endpoint with the OIDC access token, no-store semantics, response validation, stale-session protection and visible failure states.
- `services/api/test/mad-overview.service.test.cjs` covers successful aggregate reads, missing grant, expired MFA, inconsistent metrics and audit-write failure.

## Remaining acceptance — do not mark MAD complete yet

1. Add HTTP-level integration coverage for the registered controller, authentication guard, platform-admin step-up/grant enforcement, no-store headers and response contract.
2. Run the MAD endpoint against a real MongoDB replica set, verifying transaction commit/rollback and persisted audit evidence.
3. Verify the production identity provider supplies the required signed MFA context and the configured `OIDC_PLATFORM_ADMIN_ACR` / step-up age settings.
4. Verify the deployed frontend can reach the deployed API through the production origin/CORS configuration and that an authorized platform administrator sees live metrics while unauthorized/stale sessions see no metrics.
5. Confirm operational metric semantics and data-source completeness before expanding the dashboard beyond the currently implemented grant, approval, membership, demo-dataset and platform-admin audit aggregates.

## Scope and status

The earlier 404-only fallback remains useful for an older or mismatched backend deployment, but it is no longer evidence that the current main branch lacks the endpoint. The implementation is an API-backed MAD slice, not proof of full platform observability or live authenticated deployment acceptance. No module completion count changes from this reconciliation.
