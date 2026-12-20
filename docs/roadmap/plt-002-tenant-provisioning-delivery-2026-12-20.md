# PLT-002 — Tenant provisioning and lifecycle: delivery record

**Date:** 2026-12-20  
**Repository:** developulms/ulms  
**Branch:** `execution/91-module-planned-delivery-20261220`  
**Module status:** In progress — not complete

## Implemented increment

- Added privileged `POST /platform/mac/tenants` provisioning endpoint.
- Requires a verified platform-administrator principal, recent signed OIDC MFA step-up and an active `tenant.lifecycle.manage` grant.
- Validates canonical lowercase tenant slugs, bounded tenant names and an attributable administrative reason.
- Creates tenant records only in the `provisioning` state; it does not activate tenants or seed tenant data.
- Inserts the tenant registry record and appends integrity-hashed platform audit evidence in the same MongoDB replica-set transaction.
- Uses the existing strict `tenant_registry` collection validator and unique slug index; duplicate slugs return a conflict.
- Isolated tenant registry writes behind a dedicated platform tenant lifecycle repository.
- Added a live replica-set HTTP acceptance test for MFA/grant denial, provisioning, duplicate slug handling, lifecycle activation and integrity-hashed audit evidence; CI execution is pending.

## Remaining acceptance work

- Run and verify the committed authenticated HTTP + MongoDB replica-set integration test for grant denial, stale MFA step-up, successful creation, duplicate-slug handling and audit evidence; extend it with transaction rollback and concurrency races.
- Implement the full MAC tenant inventory/provisioning workspace and onboarding progress visibility in MAD.
- Connect the tenant creation workflow to IAM-006 identity provisioning, approved tenant configuration, organization hierarchy, entitlements and operational onboarding.
- Add tenant-created outbox/event delivery and retry-safe downstream provisioning orchestration.
- Verify OpenAPI, accessibility, browser end-to-end flows, tenant isolation and exact-head CI.
- Reconcile implementation and acceptance evidence with `helloinnovators4/ulms`; do not blind-copy code or claim parity.

## Status rule

This is a backend provisioning increment only. PLT-002 remains In progress until all applicable acceptance gates pass. No module is marked complete by this delivery record.
