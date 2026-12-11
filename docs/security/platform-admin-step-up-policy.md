# Platform administrator step-up policy

This document records the first reusable policy boundary for MAC/platform-administrator actions. It is not a platform grant system or a complete MAC authorization implementation.

## Trust input

The evaluator accepts only `UlmsAuthenticatedPrincipal.authenticationContext`, populated by the trusted credential resolver after OIDC signature, issuer, audience and expiry verification. It does not read request headers, request bodies, tenant roles, permissions, or the legacy `mfaVerified` boolean as proof of platform step-up.

## Required policy

- `requiredAcr` must be explicitly configured and match the verified `acr` claim exactly.
- `maxAgeSeconds` must be an integer from 60 through 900 seconds.
- Verified `amr` must be a bounded, dense native array of bounded strings.
- Accepted strong evidence is an explicit `mfa` method, or `pwd` combined with `otp` or `hwk`.
- `authTime` must be a non-negative safe integer, must not be in the future, and must be within the configured freshness window.
- Missing configuration, malformed claims, stale evidence, and weak methods fail closed.

## Security boundary

Passing this evaluator proves only that the principal carries recent verified step-up evidence under the configured ACR policy. It does not grant platform permissions, establish a platform administrator grant, authorize a target, satisfy independent approval, or persist audit evidence. Those controls must be enforced separately by the future platform authorization service and transaction boundary.

## Validation

The companion test suite covers valid evidence, missing configuration, ACR mismatch, weak methods, stale and future timestamps, malformed/sparse/accessor-backed arrays, inherited claims and rejection of the legacy MFA flag as a substitute.
