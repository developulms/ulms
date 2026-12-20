# ULMS MFA assurance and privileged step-up

## Current IAM-002 delivery slice

ULMS API authentication already verifies OIDC access-token signatures, issuer/audience, expiry, token revocation and server-side tenant membership. The trusted OIDC resolver records signed `acr`, `amr` and `auth_time` claims and marks `mfaVerified` only when the configured explicit MFA marker is present and the signed authentication time is within the configured freshness window (default five minutes). The default accepted marker is `mfa`; single methods such as `otp`, `hwk`, `webauthn` or `fido` are not automatically treated as multi-factor authentication.

This increment makes that evidence enforceable at the HTTP route boundary:

- Adds `@RequireMfa()` metadata for privileged operations.
- The global authentication guard checks the principal returned by the trusted resolver, never a request header/body value.
- Routes fail closed with HTTP 403 unless the trusted principal has `mfaVerified === true`.
- Applies step-up enforcement to platform configuration publication, managed secret-reference publication and platform administrator grant inventory inspection.
- Existing provider-configured MFA assurance settings remain authoritative; deployments can configure explicit accepted AMR markers only after validating their identity-provider semantics.

## Provider-managed enrollment and recovery

ULMS does not store raw TOTP seeds, recovery codes or MFA secrets in application MongoDB. Enrollment, authenticator challenge, device lifecycle and recovery remain delegated to the configured OIDC identity provider, which must emit a signed explicit MFA assurance marker and a fresh `auth_time`. This avoids creating a second application-managed factor vault while the secret-management workstream is still in progress.

Deployment acceptance still requires:
- Configure the identity provider's MFA enrollment, challenge, recovery and privileged-user policy.
- Confirm the provider's signed AMR/ACR semantics and set `OIDC_MFA_AMR_VALUES` only to verified multi-factor markers.
- Confirm the OIDC resolver's `mfaMaxAgeSeconds` policy and clock tolerance meet the institution's step-up policy.
- Verify that all sensitive routes are annotated and no alternative mutation path bypasses the route guard.
- Add live IdP browser acceptance for enrollment, challenge, recovery and factor removal, plus negative tests for stale or single-factor tokens.

## Focused coverage

`services/api/test/authentication-mfa-guard.test.cjs` covers denial when MFA evidence is absent, false or only a single factor, acceptance of a trusted recent MFA principal, and annotations on the privileged routes. Existing OIDC resolver tests cover signed MFA claim interpretation and freshness.

**Status: trusted MFA step-up enforcement increment implemented; IAM-002 remains In Progress and is not complete.**
