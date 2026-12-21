# ULMS MFA assurance and privileged step-up

## Current IAM-002 implementation foundation

ULMS preserves the signed OIDC authentication context (acr, amr and auth_time) on the trusted authenticated principal. The platform-admin step-up policy evaluates that context against a configured required ACR, explicit MFA method semantics and a bounded freshness interval. It does not trust request headers, request bodies, role labels or the legacy mfaVerified boolean as independent proof.

The policy is used by privileged MAC services, including platform grant inventory, hosting access, demo-data administration and audit read/export. Those services perform the step-up decision together with their active-grant/scope checks and transactionally append the security audit outcome. This preserves an auditable denial path for missing, weak or stale MFA evidence.

The accepted AMR semantics must be configured and verified against the identity provider. A single authentication method must not automatically be interpreted as multi-factor authentication. The step-up policy bounds the configured age and rejects future or malformed authentication times.

## Provider-managed factor lifecycle

ULMS does not store raw TOTP seeds or recovery codes in application MongoDB. Enrollment, authenticator challenge, device lifecycle, recovery and factor removal remain delegated to the configured OIDC identity provider, which must emit signed and correctly interpreted assurance claims.

## Remaining acceptance

1. Configure provider enrollment, challenge, recovery, factor removal and privileged-user policies.
2. Validate each provider's ACR/AMR semantics and freshness behavior before enabling production values.
3. Inventory every sensitive platform, finance, identity and tenant-administration route; verify every path invokes the service-level step-up and audit policy.
4. Add live identity-provider browser tests for enrollment, challenge, recovery, stale sessions and factor removal.
5. Verify cross-tenant authorization, session binding, durable audit evidence and step-up on every privileged MAC workflow.

**Status: In progress, not complete.** Existing signed OIDC and service-level step-up foundations are not proof that provider-managed factor lifecycle or every sensitive route has been accepted end-to-end.
