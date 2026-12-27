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


## Current implementation increment — 27 December 2026

The current-main LIB-002 replacement branch now adds a tenant-scoped MongoDB Native digital-resource registry alongside the existing pure entitlement policy evaluator:

- Strict collection validator and tenant/resource indexes; creation is bound to an active digital catalogue record and writes a transactional outbox event.
- Resource availability filters active parent catalogue records, active resource state, role policy and unexpired licence windows.
- Managed lifecycle endpoint supports active → suspended/archived and suspended → active/archived. Archived is terminal. Writes use expected-update-time compare-and-set inside a MongoDB transaction and append lifecycle outbox events.
- Reactivation requires an active digital catalogue parent and an unexpired licence. Managed listing can filter active, suspended or archived; the available-to-user listing remains active-only.
- Tests cover transactional creation, role/licence/parent filtering, hostile input snapshots, lifecycle transitions, stale writes and terminal archive.

This increment does **not** close the acceptance items above. Provider host allowlists/adapters, license registry linkage to the existing policy evaluator, atomic concurrency leases, provider entitlements/delivery, lifecycle controls in the frontend, MAC/MAD administration/observability, offline/device integration, replica-set cross-tenant/concurrency tests and browser accessibility/E2E remain outstanding. Exact-head CI is pending; this is not a verified or completed module.


### Timestamp validator correction — 27 December 2026

The first exact-head workspace test run exposed an incorrectly escaped timestamp regular expression in the lifecycle compare-and-set input validator. The validator now uses the intended canonical UTC ISO-8601 pattern, and stale canonical timestamps reach the concurrency conflict check rather than being rejected as malformed input. The regression is included in the next exact-head full API test run.

### Inactive resource listing authorization — 27 December 2026

Managed list queries for suspended or archived resources now require `library.digital-resource.manage`; ordinary active-resource reads continue to require `library.digital-resource.read`. This prevents a read-only role from enumerating inactive licence/resource inventory. A regression test verifies active reads remain available to readers while suspended/archived filters are denied without the manager grant.

### MongoDB snapshot test-double correction — 27 December 2026

The first rerun after timestamp validation correction exposed a test-double fidelity issue: its `updateOne` mutated the same JavaScript object previously returned by `findOne`. Real MongoDB reads return a detached document snapshot, so the test double now replaces the stored map entry rather than mutating the caller's snapshot. This preserves the pre-update status for transactional outbox assertions and tests the service against MongoDB-like read semantics. No production service behavior was changed for this test-only correction.