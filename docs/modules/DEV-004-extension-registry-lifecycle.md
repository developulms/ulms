# DEV-004 — Extension registry and lifecycle

## Implemented increment

Adds a deterministic, fail-closed extension manifest validator and activation policy.

- Requires a normalized extension identifier, immutable semantic version, publisher identity and explicit platform or tenant ownership scope.
- Requires supported ULMS API major versions and runtime declarations.
- Accepts only unique, explicit allowlisted capabilities; wildcard and privileged platform capabilities are rejected.
- Requires artifact SHA-256, signature-attestation and SBOM references as provenance metadata.
- Enforces bounded memory, CPU and execution timeout declarations.
- Requires an approved lifecycle state, independent publisher/approver/operator identities and a fresh approval before activation.
- Enforces exact tenant scope, platform-only scope, API compatibility, runtime compatibility and prerelease opt-in.
- Returns bounded policy reason codes without exposing credentials or artifact contents.

## Security and operational boundary

This is a pure metadata and activation-policy foundation. It does not verify signature bytes, download or scan artifacts, resolve dependencies, execute or sandbox extensions, persist registry state, issue grants, or deploy extensions. The attestation and SBOM references are declarations only; a trusted registry pipeline must independently verify artifact digests, signatures and provenance before activation.

## Acceptance still outstanding

1. MongoDB Native registry persistence, strict schema validation, tenant/platform indexes and immutable version lifecycle.
2. Trusted publisher onboarding, credential scopes, independent approval workflow, RBAC/ABAC and revocation.
3. Signature verification, SBOM/provenance validation, dependency and malware scanning, license policy and artifact storage.
4. Sandboxed execution, resource enforcement, network egress controls and extension isolation.
5. API/worker lifecycle, audit and transactional outbox events, rollback and compatibility enforcement.
6. Developer portal, install/upgrade/uninstall flows, tenant administrator UX and MAC governance.
7. Replica-set concurrency, cross-tenant negative tests, browser accessibility/E2E and operational monitoring.

**Status: implementation foundation only.** Do not mark DEV-004 complete until the full registry, verification, sandbox, governance and tenant acceptance criteria pass.
