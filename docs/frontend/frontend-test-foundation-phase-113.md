# Frontend test foundation and OIDC verification — Phase 113

## Scope

Restore an executable frontend test command without adding a third-party test dependency or changing the frozen workspace lockfile. The first test slice targets the security-critical OIDC ID-token verifier restored in Phase 112.

## Implementation

- Extract the RS256/JWKS/claim verifier into the isolated `src/oidc-id-token.mjs` module, with a TypeScript declaration for the Vite application.
- Keep the OIDC authorization-code flow, state, PKCE, nonce lifecycle and in-memory access-token handling in `auth-client.ts`.
- Add a web-workspace `test` script using Node's built-in test runner.
- Add cryptographically signed test fixtures generated at runtime; no real user, tenant or identity-provider secrets are used.
- Cover valid signature/claims, tampered signatures, issuer/audience/nonce/expiry mismatch, multi-audience authorized-party enforcement, unsupported algorithms, missing keys and unavailable JWKS.
- Avoid introducing Vitest, jsdom or Testing Library until dependency and lockfile updates can be made and verified coherently.

## Boundaries and next work

This is the first frontend test foundation, not a complete UI test suite. Port the recovered component tests to the active authenticated request client and current component interfaces. Add interaction tests for MAC/MAD, Gradebook, released results, route navigation, accessibility and tenant/account changes. Continue end-to-end browser tests against authenticated tenant-scoped API environments.

Server-side access-token verification, tenant membership and authorization remain authoritative. Client-side ID-token verification is defense in depth.

## Verification

The PR must pass frozen-lockfile install, workspace typecheck, production/PWA build, all workspace tests, CodeQL, dependency review and repository governance on its exact head.
