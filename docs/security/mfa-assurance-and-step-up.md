# ULMS MFA assurance and privileged step-up

## IAM-002 implementation increment

The trusted OIDC resolver derives MFA evidence from signed identity-provider claims and a bounded authentication-time freshness policy. The API does not trust request headers or body fields as evidence of MFA.

This increment adds `@RequireMfa()` route metadata and a fail-closed check in the global authentication guard. It protects current privileged MAC operations:
- platform administrator grant inventory;
- hosting workspace access;
- demo-data inventory, standard fixture template and all approval lifecycle routes;
- platform audit event reading and export.

The route guard requires the trusted authenticated principal to carry `mfaVerified === true`. Existing service-level checks remain in place and continue to validate the configured signed ACR/AMR assurance context, active grant, scope and audit behavior. This is defense in depth, not a replacement for the service authorization policy.

## Provider-managed factor lifecycle

ULMS does not store raw TOTP seeds or recovery codes in application MongoDB. Enrollment, authenticator challenge, device lifecycle and recovery remain delegated to the configured OIDC identity provider. The provider must emit signed, explicitly validated MFA assurance claims and a fresh authentication time.

## Remaining acceptance

1. Configure provider enrollment, challenge, recovery, factor removal and privileged-user policies.
2. Validate each provider's ACR/AMR semantics and freshness behavior before enabling production values.
3. Inventory every sensitive platform, finance, identity and tenant-administration route; add route metadata and negative tests for bypass paths.
4. Add live identity-provider browser tests for enrollment, challenge, recovery, stale sessions and factor removal.
5. Verify cross-tenant authorization, session binding, audit evidence and step-up on all privileged MAC workflows.

**Status: In progress, not complete.** The current increment enforces MFA at the route boundary for the listed MAC operations; it does not implement provider enrollment/recovery or prove complete ecosystem-wide route coverage.
