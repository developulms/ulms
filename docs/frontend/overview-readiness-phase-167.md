# Phase 167 — live overview readiness indicators

**Status:** implementation candidate; CI verification pending.  
**Scope:** replace static overview readiness labels with values derived from the current browser session and validated application configuration.

## Delivered

- The University Overview receives the current authenticated-session state and selected tenant state from the application shell.
- OIDC readiness is derived only from the presence of both public frontend configuration values: `VITE_OIDC_ISSUER` and `VITE_OIDC_CLIENT_ID`. The label says “Configuration present”; it does not claim that discovery, sign-in or the provider is reachable.
- Tenant readiness distinguishes signed-out state, authenticated state without an institution selection, and a tenant selected from the authenticated session.
- Academic API readiness deliberately says “Load and validate on workspace access”. It does not claim backend health without an actual domain request and response validation.
- A pure readiness model is used by the UI and covered by tests for signed-out, authenticated/no-tenant and authenticated/selected-tenant states.

## Security and truthfulness boundaries

- No OIDC secret is exposed; the checked values are public client configuration.
- A client-side tenant selection is presentation state only. The API continues to enforce trusted tenant context and authorization.
- OIDC configuration presence is not proof of provider reachability or successful authentication.
- Academic API readiness is not inferred from navigation or screen presence.
- No sample institutional data or synthetic successful API response is introduced.

## Verification

The PR's required checks must pass on the exact candidate commit: frontend test suite, typecheck, production build, PWA verification, dependency review, governance and CodeQL. Merge only after all required checks succeed.
