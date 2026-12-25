# OFF-002 — Tenant- and user-partitioned IndexedDB persistence

## Canonical implementation

ULMS uses one canonical browser persistence adapter: `apps/web/src/scoped-offline-cache.mjs`, backed by `createIndexedDbOfflineStorage`. Do not introduce parallel IndexedDB databases or competing record stores for the same OFF-002 lifecycle.

The adapter:
- Stores only explicitly allowlisted published course catalogue, learning content and academic calendar records.
- Partitions records by verified tenant and authenticated subject.
- Applies bounded TTL and 256 KiB payload limits with bounded depth, nodes, fields and array sizes.
- Snapshots own data descriptors and rejects getters without invoking them, inherited/hidden/symbol fields, unsafe prototypes, sparse/extended arrays, cycles, hostile Proxy reflection and sensitive identity/academic/financial fields.
- Revalidates stored entries on read and deletes corrupt or expired records.
- Supports put/get/list/delete, tenant-subject scope clearing and expiry maintenance.
- Provides an explicit lifecycle binding for verified tenant changes and session expiry.

## Security and lifecycle boundaries

This is client-side partitioning and data minimization, not a server authorization boundary or encryption claim. The scope must come from the authenticated application's current tenant and subject context, never from a cached record or client-controlled payload. Domain adapters must explicitly opt in; no API response is cached automatically. Logout and tenant switching must clear the prior verified scope.

Browser storage is best-effort and may be evicted. Server-side authorization and online revalidation remain authoritative.

## Acceptance still outstanding

- Wire approved domain adapters into the application shell with explicit per-domain cache decisions.
- Add browser-backed IndexedDB integration tests across supported browsers.
- Verify quota/eviction, schema upgrade, blocked-tab and recovery behavior.
- Add offline UX for stale/expired records and revalidation when connectivity returns.
- Complete accessibility, PWA install/offline and device trust acceptance.
- Complete OFF-003 durable synchronization and conflict handling.

OFF-002 remains **In progress**, not complete. A policy helper, green CI run or browser-local store does not establish a fully operational offline lifecycle.
