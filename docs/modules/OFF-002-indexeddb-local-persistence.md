# OFF-002 — IndexedDB local persistence

## Implemented foundation

The existing `apps/web/src/scoped-offline-cache.mjs` provides an IndexedDB adapter and tenant/user-scoped cache for three explicitly approved read-only resource kinds: published course catalogue, published learning content and published academic calendar.

This increment hardens stored-entry integrity:
- Revalidates the storage key, tenant and subject partition, permitted kind and record identifier on every read.
- Validates creation/expiry chronology and enforces the seven-day maximum TTL even if persisted entries are tampered with.
- Rechecks payload JSON shape, size and nested sensitive-field exclusions before returning cached data.
- Deletes corrupted or expired entries on read and purges structurally invalid/tampered entries during maintenance.
- Retains lifecycle cleanup on verified tenant-context change and session expiry.

Tests cover tenant/user separation, delimiter-safe scope keys, allowlisted resource kinds, sensitive-field rejection, TTL expiry, scope purge, lifecycle cleanup, corrupted payload removal and malformed TTL cleanup.

## Required before production acceptance

1. Add browser IndexedDB integration tests and cross-tab coordination.
2. Add content-specific schemas, quota handling, cache-version migrations and offline observability.
3. Verify browser logout, tenant switch, account suspension and session revocation clear the correct scope across tabs/devices.
4. Add signed content/version provenance and safe stale-content invalidation.
5. Keep restricted grades, finance, identity documents, student-support records and transactional mutations out of the cache.
6. Implement durable offline writes and server reconciliation in OFF-003/OFF-004; this cache remains read-only.

**Status: In progress, not complete.** This increment does not implement queued mutations, synchronization replay, conflict resolution or device registration.
