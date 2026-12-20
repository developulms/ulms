# PLT-003 — Platform configuration registry delivery record

**Date:** 2026-12-20  
**Repository:** developulms/ulms  
**Branch:** `execution/91-module-planned-delivery-20261220`  
**Status:** In progress — not complete

## Delivered increment

- Added MongoDB migration `0053-platform-configuration-registry` and registered it after migration 0052.
- Created a strict `platform_configuration_versions` collection with platform/tenant scope validation.
- Added unique indexes for scope/key/version and one current version per scope/key, plus a bounded created-time cursor index.
- Added privileged `POST /platform/mac/configurations` publishing and `POST /platform/mac/configurations/read-current` current-version read endpoints; scope and key inputs stay in no-store request bodies rather than URLs.
- Writes require trusted platform administrator identity, recent signed OIDC MFA step-up and an active `platform.configuration.manage` grant.
- Reads require an active `platform.configuration.read` grant.
- Both successful and denied reads/writes append integrity-hashed platform audit evidence in the same MongoDB transaction.
- Publishing retires the prior current version and inserts a new immutable version in one transaction.
- Validates canonical scope/tenant/key binding, trimmed reason, JSON-only payloads, nesting and 16 KiB bounds, and rejects secret material, MongoDB operator/dotted keys and prototype-sensitive names. Secret values must remain in managed secret stores and only references belong in configuration.
- Added a dedicated MAC configuration registry workspace and navigation route with scoped lookup, JSON editing, publishing, live API responses and fail-closed authorization feedback.
- Added migration 0054 to extend the strict platform grant validator with a distinct `platform.configuration.read` permission, preserving least-privilege separation from write access.
- Isolated raw MongoDB collection access behind a dedicated platform configuration repository and added tenant lifecycle repository isolation for the parallel PLT-002 increment.
- Added focused tests for scope validation, unsafe values, version advancement, audited reads and denied-write audit persistence, plus migration registration/schema/index tests.
- Added a live replica-set HTTP acceptance test for distinct read/write grants, stale MFA rejection, immutable version advancement, secret rejection and integrity-hashed audit evidence; CI execution is pending.

## Remaining acceptance work

- Run exact-head TypeScript build and API tests; fix any compile, lint, migration checksum or test failures.
- Run and verify the committed authenticated HTTP + MongoDB replica-set integration test for distinct permission denial, stale MFA rejection, version advancement, current-version reads and audit evidence; extend it with transaction rollback and concurrent version publication races.
- Extend the MAC configuration workspace with history/compare/rollback workflows, policy preview and operator-facing validation errors.
- Implement managed-secret reference resolution and approved Vercel Development/Preview/Production synchronization with dry-run, verification, rollback and secret redaction.
- Add configuration schema registry and typed validation contracts per namespace; enforce tenant-specific policy inheritance and override rules.
- Reconcile implementation with `helloinnovators4/ulms` without claiming code parity or acceptance.

## Status rule

This increment provides a usable versioned configuration API foundation, not the complete platform configuration product. PLT-003 remains In progress until frontend, HTTP/replica-set, operational and security acceptance gates pass.
