# Tenant demo-fixture consumer parity — Phase 123

## Scope

Restore the recovered original's tenant-scoped, read-only demo-fixture consumer as a dedicated destination in the current development frontend. This preserves a distinct tenant-facing capability rather than conflating it with the privileged MAC dataset-governance console.

## Delivered frontend changes

- Added `TenantDemoFixtureConsumer` as a dedicated tenant workspace and registered it in the application's shareable workspace navigation.
- The active tenant selected by the authenticated application session is prefilled; the tenant identifier remains an untrusted selection hint and is independently verified by the API.
- Requests use the in-memory OIDC bearer token, omit ambient credentials, disable caching, and do not persist tokens or fixture data. In-flight reads are aborted on unmount and synchronously invalidated before paint whenever either the active tenant or bearer-token session changes. The selected tenant, dataset identifier, displayed manifest, notices and errors are cleared at that boundary; responses from superseded or aborted requests are ignored before and after JSON parsing.
- The screen is read-only and accepts only TEST/SANDBOX fixture manifests with a matching dataset identifier, non-empty records, `demoOnly: true`, known entity types and primitive attributes.
- Unauthorized, unavailable, malformed and empty-session states are explicit. A failed or invalid response is never rendered as trusted fixture data.
- Added dependency-free Node contract tests for valid manifests, dataset mismatch, production/non-demo records, empty manifests, unsupported environments and nested attributes.

## Backend and integration boundary

The current development repository does not yet contain the tenant demo-fixture controller/service route. The screen therefore reports the API as unavailable until the verified backend route is reconciled from the recovered source and integrated. The caller-supplied tenant header is never an authorization boundary; the server must resolve authenticated membership, enforce tenant and dataset policy, and audit every access.

## Safety and acceptance

- No production seeding, institutional-record mutation or client-side authorization is introduced.
- The MAC console remains the privileged dataset lifecycle control plane; this consumer only reads approved synthetic fixtures.
- This increment does not change module completion counts or claim that the tenant fixture backend is integrated.
- Required CI: web typecheck, production/PWA build, full web test suite, CodeQL, dependency review and repository governance.
