# MAC environment configuration workspace — Phase 116

## Scope

Add a dedicated Master Admin Console workspace for the explicit ULMS requirement that environment configuration be governed centrally by MAC and synchronized to Vercel.

## Frontend coverage

- Add a dedicated MAC environment route in the application navigation and workspace metadata.
- Show the required environment inventory categories: public application configuration, server-side secret references, and integration credentials/provider settings.
- Show Vercel target scopes for Development, Preview and Production.
- Present the governed change lifecycle: versioned draft, redacted review, independent approval, synchronization, deployment verification and rollback.
- Document secret-handling requirements and prohibit rendering secret values in browser UI, URLs, local storage or logs.

## Honest implementation boundary

The active backend does not currently expose a MAC environment-configuration API, secret-manager adapter or Vercel synchronization integration. The new console therefore labels all inventory and sync capabilities as API pending. It does not read or write environment values, does not claim that Vercel is connected, and does not simulate synchronization success.

## Canonical module acceptance alignment

The existing 91-module register remains unchanged in count. The acceptance criteria for MAC-002 (Platform configuration console) and OPS-005 (Deployment and environment configuration) now explicitly require approved, versioned Vercel synchronization for Development, Preview and Production, deployment verification and rollback.

## Required backend integration before operational status

1. Tenant/platform-scoped environment inventory and versioned configuration APIs.
2. Secret-manager reference integration with redaction and rotation lifecycle.
3. Independent privileged approval and MFA step-up for sensitive changes.
4. Vercel provider adapter for Development, Preview and Production scopes.
5. Idempotent synchronization, deployment health verification, rollback and immutable audit events.
6. MAC-controlled access policies and acceptance tests proving that secrets never reach browser clients or logs.

## Frontend security regression coverage

The frontend test suite checks that the environment console fails closed unless a server authorization check succeeds, clearly labels the environment control-plane and Vercel APIs as pending, and does not collect or render secret values in the browser. The hosting access endpoint requires a signed recent-MFA context and an active platform grant; environment configuration, secret-manager and Vercel APIs remain separate outstanding capabilities.


## Security implementation update — Phase 232 (19 December 2026)

- Cloud & Hosting is mounted inside the Master Admin Console boundary.
- The route requires an authenticated access token **and** an explicit server-verified platform-administrator authorization decision. The route currently passes `platformAdminVerified={false}` deliberately; no client-side claim or ordinary login can enable it.
- `MacEnvironmentConsole` defaults the verification flag to false and renders no privileged children unless both conditions are met.
- Regression tests cover the fail-closed component and route wiring. PR [#651](https://github.com/developulms/ulms/pull/651) merged to `main` as `5bc7c7e7232d970a89fecae11dfb6217508aee09` after CI, CodeQL, dependency review and repository governance passed.
- This closes the unsafe route-exposure gap only. It does **not** implement the backend authorization handshake for this workspace, MAC environment inventory API, secret-manager integration, Vercel synchronization, or live deployment lifecycle. The hosting workspace remains intentionally inaccessible until the server authorization integration is completed and verified.

The frontend security test is evidence of fail-closed behavior, not proof of platform-admin access being operational.

## Server authorization integration — Phase 233 (19 December 2026)

- Added migration `0050` to extend the strict platform-admin grant validator with `platform.hosting.manage`; it preserves existing grant permissions and fails closed if the established validator is missing or malformed.
- Added `GET /platform/mac/access/hosting` under the platform MAC controller.
- The API requires a trusted authenticated principal, signed OIDC recent-MFA step-up claims satisfying `OIDC_PLATFORM_ADMIN_ACR`, and an active `platform.hosting.manage` grant. It does not trust browser roles, request headers, or client-supplied authorization flags.
- Every allow/deny decision is written transactionally to the platform audit collection with a SHA-256 integrity hash. Audit unavailability fails closed.
- The frontend requests this endpoint when the Cloud & Hosting route is selected and mounts privileged workspace children only after a successful server response. The component still defaults to deny.
- Automated tests cover the grant-schema migration, service allow/deny decisions, authenticated HTTP route behavior against a MongoDB replica set, permission and MFA checks, transaction/audit evidence, and frontend route wiring. CI and integration acceptance are pending until the PR checks complete.
- The migration makes the new permission representable in MongoDB; a governed grant-issuance/approval workflow and an assigned active hosting grant are still required before an administrator can pass the check.
- This is an authorization gate only. It does **not** implement MAC environment inventory/mutation, secret-manager integration, Vercel synchronization, provider credentials, deployment orchestration, approval workflows or production verification.


## Route authorization correction — 19 December 2026

- The dedicated MAC Environment navigation route now requests the same server-side `GET /platform/mac/access/hosting` decision used by Cloud & Hosting.
- Both routes fail closed until the API confirms an active `platform.hosting.manage` grant and recent signed MFA step-up; the frontend does not accept browser role claims or a signed-in session alone.
- Added regression coverage for both route bindings and the authenticated authorization request.
- This correction makes the privileged console's access gate reachable through its own navigation destination. It does not change the explicitly pending environment inventory, secret-manager, Vercel synchronization, or deployment-execution capabilities.
