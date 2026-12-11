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

The frontend test suite checks that the environment console fails closed without a platform-administrator session, clearly labels the control-plane and Vercel APIs as pending, does not collect or render secret values in the browser, and retains independent approval, recent-MFA and post-sync verification requirements. These tests protect the documented boundary; they do not imply that the environment or Vercel API has been implemented.
