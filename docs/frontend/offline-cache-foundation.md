# Tenant- and user-scoped offline cache foundation

This increment provides a bounded IndexedDB storage primitive for the OFF-002 workstream. It is not a complete offline synchronization implementation.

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
- Expired or malformed entries are discarded on read; a maintenance operation can purge expired records.
- Tenant/user scope cleanup is available for logout, tenant switching and account revocation integration.
- The API is read-only. It does not queue mutations, replay requests, resolve conflicts or claim server acceptance.
- IndexedDB is browser storage, not a trusted secret vault. Do not put grades, financial records, health/student-support records, identity documents or other restricted personal data in this cache.
- A cache miss or unavailable IndexedDB must fall back to authenticated online retrieval; cached content is never authoritative for enrolment, grades, payments, attendance or other transactions.

## Remaining OFF-002/OFF-003 acceptance work

This primitive still requires application-level mounting of the lifecycle binding with the authenticated tenant/subject context, data-source allowlists, content-specific schema validators, storage quota handling, browser E2E coverage, cross-tab coordination, cache-version migrations and operational telemetry. The helper is implemented and unit-tested but is not yet wired into the authenticated application shell. Durable offline writes, idempotent synchronization, server conflict detection and replay are separate OFF-003/OFF-004 deliverables.

No module status or live-acceptance state is promoted by this foundation increment.
