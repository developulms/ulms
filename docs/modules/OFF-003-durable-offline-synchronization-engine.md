# OFF-003 — Durable offline synchronization engine

**Module ID:** OFF-003  
**Workstream:** Offline and device capabilities  
**Dependencies:** OFF-002 (IndexedDB persistence), INT-003 (durable event and synchronization infrastructure)  
**Catalogue status:** In progress — tenant/device-bound mutation-envelope and conflict-outcome policy implemented; IndexedDB queue, service worker sync and server persistence remain outstanding.

## Purpose

Provide controlled, recoverable offline operations for approved ULMS data classes without exposing sensitive institutional records or silently overwriting server state. Offline operation is policy-governed, device-bound, tenant-partitioned and conflict-aware.

## Implemented foundation

- `services/api/src/offline/offline-sync-policy.ts` creates immutable mutation envelopes using trusted tenant ID, registered device ID and device policy supplied separately from client payload.
- Device policy must be enabled, tenant/device-matched, bounded to at most 5 MiB per payload, and carry a policy expiry.
- Offline aggregate types are allowlisted to public course content, user preferences and draft workspaces. Official grades, attendance, transcripts, finance, identity, personnel and other unapproved types are rejected.
- Classification is derived from the aggregate type by policy; clients cannot label restricted content as public or internal.
- Mutation envelopes validate aggregate identity, operation, base/schema version, local sequence, payload size, SHA-256 digest, idempotency key and bounded expiry.
- Sync responses are bound to the exact tenant, device and operation. Accepted responses acknowledge a newer server version; conflict responses remain explicit conflicts; rejected responses require a reason.
- Conflicts are surfaced and never auto-resolved using last-write-wins. A new retry must be built against an explicitly refreshed server version.
- Regression tests cover tenant/device policy, allowed data classes, payload/version constraints, expiry, strict input shape, acknowledgement, conflict, rejection and replay protection.

## Explicitly outstanding

This is a pure policy only. It does not provide:
- IndexedDB-backed durable queue, partitioning, migrations, quota management or browser transaction recovery;
- Service Worker/background sync, retry/backoff, connectivity detection, replay scheduling or app-update coordination;
- device registration, cryptographic device identity, local encryption/key lifecycle or secure storage;
- payload canonicalization, server-side digest recomputation, schema validation or field-level privacy review;
- tenant-scoped MongoDB sync inbox/outbox, unique idempotency indexes, conflict persistence or concurrent replay serialization;
- authenticated sync APIs, authorization, event consumers or audit/outbox transactions;
- merge UI, user-mediated conflict resolution, stale-record repair or data export/deletion;
- real-browser installability/offline tests, device SDK/Local Bridge integration or replica-set failover acceptance.

## Core invariants

1. Tenant and device identities are trusted server/device-registry context, never client-supplied scope.
2. Offline policy is deny-by-default. Only explicitly allowed aggregate types and classifications may be queued.
3. Do not cache authentication credentials, payment data, identity documents, personnel records, grades, attendance or official transcripts in generic offline storage.
4. Classification is derived from trusted aggregate policy, not client declarations; the service must validate payload schema and recompute digest/size.
5. Every mutation is tenant/device/operation bound, idempotent and expires under a registered device policy.
6. A server-version mismatch is an explicit conflict. No generic last-write-wins or silent overwrite is permitted.
7. Acknowledgement, conflict and rejection outcomes are terminal for one operation envelope; retries create a new operation against a fresh server version.
8. Local queues must be encrypted at rest with revocable device keys; key revocation must make cached data inaccessible.
9. Sync, audit, inbox/outbox and domain mutation must use durable idempotency and transactional boundaries.
10. Offline acceptance requires browser/device tests for airplane mode, reload, service-worker update, quota exhaustion, device revocation, conflict, duplicate replay and recovery.

## Required next delivery

Implement encrypted IndexedDB queue and schema migration, registered-device key lifecycle, Service Worker background sync, tenant-scoped durable server inbox/outbox and sync APIs, server-side payload validation/digest recomputation, conflict-resolution workspace, audit/observability, ULMS Device SDK/Local Bridge integration and real-browser/device acceptance.
