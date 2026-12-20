# OFF-002 — IndexedDB local persistence delivery record

**Date:** 2026-12-20  
**Repository:** developulms/ulms  
**Branch:** `feature/off-002-indexeddb-local-persistence`  
**Status:** In progress — initial scoped persistence foundation and management UI implemented; module not accepted.

## Delivered increment

- Added an IndexedDB v1 store with a versioned database, a scoped records object store, and a tenant-scope index.
- Every store instance is constructed from the verified `/auth/session` subject identifier and active tenant identifier. Record keys include both identities and the approved content category, preventing one tenant or signed-in subject from reading/deleting another scope through the module API.
- Added an explicit allowlist of two non-sensitive content categories: `published-course-material` and `public-notice`. Unsupported categories fail closed.
- Payload validation accepts only bounded plain JSON objects with own enumerable data properties; accessors, symbols, cycles, unsupported values, non-finite numbers, excessive nesting, and prohibited sensitive-field names are rejected.
- Limits each record to 256 KiB and retention to a maximum of 30 days (default seven days). Expired records are not returned and are removed during reads/listing; deletion and clear operations remain identity-scoped.
- IndexedDB unavailability does not fall back to localStorage, service-worker caches, or an unscoped in-memory substitute.
- Integrated the scoped store status, per-category counts, refresh and identity-scoped clear action into the Devices workspace. Sign-out/session expiry clears the in-memory identity binding; the component is keyed by the current subject and tenant.
- Added focused tests for tenant/subject isolation, prohibited fields, invalid categories, accessor rejection, expiry, clear scope, payload size and retention limits.

## Security boundary

IndexedDB is browser-origin storage and this increment does **not** encrypt data at rest. The two categories are reserved for explicitly approved public/reference content only. Credentials, tokens, grades, marks, student records, submissions, transcripts, financial data, health data and personal contact fields are rejected by the client-side field policy. Do not cache confidential, restricted, or otherwise sensitive content. Browser storage may be evicted and must not be treated as an authoritative record.

## Verification coverage in this increment

- Automated tests exercise tenant+subject partitioning, allowlisted categories, sensitive-field/accessor rejection, payload and retention bounds, expiry handling and identity-scoped deletion.
- Frontend integration tests verify session-derived identity binding, tenant/session invalidation, no localStorage/service-worker-cache fallback and the explicit non-encryption warning.
- The first CI pass exposed stale programme-count assertions and a test fixture with equal expiry for both identities; those expectations and the fixture have been corrected in the current branch. A fresh exact-head CI run is still required to establish a passing result.

## Remaining acceptance

- Connect a server-authorized pin/unpin workflow for published content with explicit server-side offline eligibility and data-classification policy; do not infer eligibility from a published status alone.
- Add a browser encryption/key-management design before considering sensitive or restricted content for offline persistence.
- Complete browser tests against real IndexedDB implementations (Chromium, Firefox and WebKit), including quota exhaustion, eviction, blocked upgrades, concurrent tabs and service-worker version changes.
- Validate identity switching, session expiry, logout and tenant switching end-to-end.
- Verify cache retention, cleanup and exact-head CI/build checks.
- Coordinate with OFF-003 durable synchronization; this store is read/cache persistence only and does not queue mutations or claim synchronization.

**Acceptance statement:** the tenant+subject-scoped IndexedDB foundation and Devices management controls are implemented. OFF-002 remains In Progress until server-approved content integration and browser acceptance are complete.
