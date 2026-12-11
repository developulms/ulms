# Academic administration API response integrity — Phase 120

## Scope

Hardened the existing academic calendar, published-policy and organization-hierarchy screens against malformed, duplicated or stale API responses.

## Calendar reads

- Validate calendar identity, lifecycle state, canonical date timestamps, timezone field shape, term lifecycle, unique term codes and optional policy references before display.
- Reject duplicate calendar IDs and malformed term records.
- Sequence refresh requests so an older response cannot overwrite a newer calendar list.

## Published policy reads

- Validate policy list envelopes and policy versions before exposing the policy selector in calendar creation.
- Sequence refreshes and clear untrusted records when the request fails.

## Organization hierarchy reads

- Validate root and child collection responses before combining them.
- Reject duplicate organization IDs, malformed parent/ancestor metadata and invalid lifecycle states.
- Keep the bounded hierarchy traversal; fail closed instead of displaying a silently truncated hierarchy when depth or the 500-record safety bound is exceeded.
- Sequence hierarchy refreshes and clear partial results on failure.

## Security

The shared request client continues to attach the authenticated access token and active tenant context. These client checks are defensive and do not replace backend tenant isolation, RBAC/ABAC or domain validation.

## Automated tests

Dependency-free tests cover calendar and term envelope validation, duplicate IDs, organization hierarchy metadata and duplicate detection while combining branches.

## Verification

Require exact-head typecheck, production/PWA build, full test suite, CodeQL, dependency review and repository governance before merge.
