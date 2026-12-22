# LIB-002 — Digital library resources

## Implemented increment

Adds a deterministic, fail-closed policy evaluator for licensed digital-resource access.

- Binds each license to one tenant and one catalog resource.
- Enforces active, suspended and revoked license states and half-open validity windows.
- Restricts view, download and offline actions to explicitly licensed actions.
- Restricts access to an explicit allowlist of verified subject roles.
- Enforces a declared maximum concurrent-session ceiling.
- Requires a separate explicit offline entitlement; view/download rights do not imply offline rights.
- Returns bounded reason codes and never returns license credentials or content data.
- Unit tests cover success, tenant/resource mismatch, inactive licenses, validity boundaries, action rights, audience, concurrency, offline restrictions and malformed inputs.

## Security and integration boundary

This is a pure metadata policy evaluator, not a content delivery service, DRM system or license registry. The caller must obtain tenant and subject identifiers and roles from verified server-side identity, perform authorization-service checks, load the license from a tenant-scoped persistent registry, atomically enforce concurrency limits, write audit/outbox events and deliver content through a secure provider adapter. Client-supplied roles, tenant IDs, resource IDs or session counts must never be authoritative.

The evaluator does not implement publisher integrations, proxy/cache controls, DRM, watermarking, subscription billing, entitlement revocation propagation, accessibility metadata or a student-facing reader. Offline rights are only an explicit policy signal; OFF-002/OFF-003 must independently enforce device/user/tenant partitioning, expiry, content restrictions and synchronization boundaries.

## Acceptance still outstanding

1. MongoDB Native tenant-scoped digital-license registry, schema validator, indexes, revisioning and transactional lifecycle.
2. Trusted role and entitlement resolution from IAM/RBAC/ABAC and course/library membership.
3. Atomic concurrency/session leases, expiry, renewal, revocation and distributed enforcement.
4. Publisher/content-provider adapters, signed URL or proxy delivery, rate limits and cache isolation.
5. MAC licensing and provider administration; MAD usage, failures, spend and capacity visibility.
6. Student/faculty digital-resource discovery, accessible reader, citations, downloads and entitlement UX.
7. Offline entitlement integration with device registration and durable cache policy.
8. Replica-set concurrency, cross-tenant negative, revocation-race, provider and browser accessibility/E2E acceptance.

**Status: In progress — implementation foundation only.** Do not mark LIB-002 complete until registry, entitlement, content delivery, UX, security and full acceptance criteria pass.
