# DEV-003 — ULMS SDK distribution and compatibility

## Implemented increment

Adds a deterministic, immutable SDK release-manifest policy and consumer compatibility evaluator.

- Requires a scoped `@ulms/*` package name, stable semantic version and explicit release channel/lifecycle.
- Declares supported ULMS API major versions and unique runtime compatibility ranges for browser, Node.js and React Native.
- Requires a SHA-512 Subresource Integrity digest and a UTC publication timestamp.
- Validates deprecation, support-end and retirement chronology; retired releases are never selected as compatible.
- Evaluates a consumer runtime/version and API major against the manifest and returns bounded reason codes rather than package metadata or secrets.
- Requires explicit opt-in for beta/preview channels and enforces the declared support boundary for deprecated releases.

Focused tests cover immutable output, malformed metadata, duplicate compatibility declarations, runtime/API mismatch, prerelease opt-in and lifecycle transitions.

## Security and operational boundary

This is a pure release-metadata policy. It does not publish packages, generate or sign artifacts, verify downloaded bytes, resolve dependency trees, install packages, issue credentials, fetch remote manifests, or guarantee runtime support. The SRI value is syntax-checked only; artifact bytes must be independently hashed and verified by a trusted publishing pipeline.

## Acceptance still outstanding

1. Define and publish supported TypeScript/JavaScript SDK packages, generated types and documented API clients.
2. Build a signed, immutable package registry/release pipeline with provenance attestations, SBOM, malware/dependency scanning and verified artifact digests.
3. Integrate DEV-001 API contracts and DEV-002 scoped credentials, including tenant-aware authorization and revocation.
4. Add automated source/API compatibility fixtures, supported-runtime CI matrices and deprecation notification.
5. Provide developer portal, installation guides, changelog, migration guides and API explorer.
6. Add registry persistence, approval, audit/outbox, download telemetry and MAD operational health.
7. Test actual package publishing, signature verification, consumer installation and upgrade/rollback flows.

**Status: Planned / implementation foundation only.** A passing manifest policy is not proof of package distribution or runtime compatibility in a real consumer environment.
