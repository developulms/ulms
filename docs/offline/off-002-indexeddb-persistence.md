# OFF-002 — Tenant- and user-partitioned IndexedDB persistence

## Implemented increment

Adds a browser IndexedDB persistence adapter for explicit offline data opt-in. The database is versioned and creates a single record store with compound tenant/subject and tenant/subject/store indexes. Records are keyed by tenant, verified subject, approved store and record ID. The adapter exposes put/get/list/delete and clearScope operations, closes database handles after each operation, applies bounded TTLs, filters expired rows and uses IndexedDB transactions for writes and scope clearing.

The policy layer allows only course-content, calendar and reference-data stores. It rejects protected identity, grade, attendance, finance, authentication and secret-like fields, non-JSON values, non-plain objects, cycles, excessive nesting, oversized arrays/objects and records above 256 KiB. TTL is bounded from one minute to seven days (24-hour default).

## Security and lifecycle boundaries

This is client-side partitioning and data minimization, not an authorization boundary: all reads and writes must still be authorized by the server when online. The scope must come from the authenticated application's current tenant and subject context, never from a record payload. Sensitive student/person records, grades, attendance, finance, tokens, credentials and session material are not eligible for this store. Domain adapters must explicitly opt in; no API response is cached automatically. Logout and tenant switching must call clearScope for the prior verified scope.

## Acceptance still outstanding

- Wire explicit approved domain adapters and tenant/user lifecycle cleanup into the application shell.
- Add browser IndexedDB integration tests across supported browsers, quota/eviction and upgrade/recovery scenarios.
- Add offline UX for stale/expired records and revalidation when connectivity returns.
- Complete accessibility, PWA install/offline tests and security review of every proposed cacheable data category.

OFF-002 remains **In progress**, not complete.

## Additional hostile-input hardening — 24 December 2026

The latest OFF-002 increment snapshots the tenant/verified-subject scope from own enumerable data properties only. It rejects inherited, hidden, symbol and accessor-backed scope properties and hostile Proxy reflection failures. The store uses the immutable normalized scope snapshot for key construction, reads, writes, listing and scope clearing rather than re-reading caller-controlled objects.

Offline payload serialization now recursively constructs a safe JSON snapshot from own enumerable data descriptors. It rejects getters without invoking them, non-enumerable properties, symbol keys, sparse arrays, arrays with extra properties, unsafe prototypes and hostile Proxy reflection traps. This is input-hardening for browser persistence, not a server authorization boundary or encryption claim.

Still outstanding: browser-backed IndexedDB integration and cross-browser tests; quota/eviction and upgrade recovery; explicit domain adapter opt-in; verified logout/tenant-switch cleanup integration; stale data revalidation; device trust and synchronization acceptance.

## Expiry cleanup increment

The adapter now exposes `purgeExpired(scope)`, which scans only the current tenant/verified-subject index partition and deletes expired records in a read-write IndexedDB transaction. Listing approved data first purges expired rows for that same scope, rather than merely hiding expired entries indefinitely. Expiry comparisons use validated safe-integer timestamps.

This remains best-effort client storage hygiene: browser quota/eviction may remove records at any time, and server-side authorization/revalidation remains authoritative. Cross-browser IndexedDB integration and upgrade/quota tests are still required.
