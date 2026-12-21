# Tenant- and user-scoped offline cache foundation

This increment provides a bounded IndexedDB storage primitive for the OFF-002 workstream. It is a bounded local-persistence foundation, not a complete offline synchronization implementation.

## Permitted cached content

Only these published, read-only resource categories are accepted:

- Published course catalogue
- Published learning content
- Published academic calendar

Each entry is partitioned by both the authenticated tenant ID and subject/user ID. Scope identifiers are encoded independently before composition so delimiter characters cannot collapse two identities into one partition. The lifecycle binding helper can purge the previous verified scope after `ulms:tenant-context-changed` and the active scope after `ulms:session-expired`; the application must supply a trusted scope reader and explicitly mount/dispose this binding.

## Safety boundaries

- Never cache access tokens, refresh tokens, passwords, credentials, authorization headers, cookies, session material or fields with equivalent sensitive names.
- Payloads must be JSON objects and are capped at 256 KiB per entry.
- Expiry is mandatory and capped at seven days; callers should choose shorter lifetimes for frequently changing institutional data.
- Every read revalidates the stored key, tenant/user partition, permitted kind, creation/expiry chronology, seven-day maximum TTL and sensitive-field policy. Corrupted or expired entries are deleted rather than returned.
- The maintenance purge removes both expired and structurally invalid/tampered entries.
- Tenant/user scope cleanup is available for logout, tenant switching and account revocation integration.
- The API is read-only. It does not queue mutations, replay requests, resolve conflicts or claim server acceptance.
- IndexedDB is browser storage, not a trusted secret vault. Do not put grades, financial records, health/student-support records, identity documents or other restricted personal data in this cache.
- A cache miss or unavailable IndexedDB must fall back to authenticated online retrieval; cached content is never authoritative for enrolment, grades, payments, attendance or other transactions.

## Remaining OFF-002/OFF-003 acceptance work

This primitive still requires data-source allowlists, content-specific schema validators, storage quota handling, browser E2E coverage, cross-tab coordination, cache-version migrations and operational telemetry. The helper is mounted by the authenticated application shell after `/auth/session` supplies the verified subject ID. It reads the current tenant from the auth client's active tenant context, purges the prior tenant/subject partition on tenant changes, and purges the active partition on session expiry. IndexedDB unavailability or cleanup failures surface an accessible warning in the application header. Durable offline writes, idempotent synchronization, server conflict detection and replay are separate OFF-003/OFF-004 deliverables.

No module status or live-acceptance state is promoted by this foundation increment.
