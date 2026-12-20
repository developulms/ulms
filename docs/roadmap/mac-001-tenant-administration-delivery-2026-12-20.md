# MAC-001 — Tenant administration console: delivery record

**Date:** 2026-12-20  
**Repository:** developulms/ulms  
**Branch:** `execution/91-module-planned-delivery-20261220`  
**Module status:** In progress — not complete

## Implemented increment

- Added `POST /platform/mac/tenants/:tenantId/lifecycle` to the privileged MAC API.
- Requires a trusted authenticated principal, a recent signed OIDC MFA step-up matching the configured platform-admin ACR, and an active `tenant.lifecycle.manage` platform grant.
- Supports only explicit lifecycle transitions: provisioning → active; active → suspended; suspended → active or archived. Archived tenants are terminal.
- Requires a canonical `expectedUpdatedAt` timestamp and uses a MongoDB compare-and-set update inside the replica-set transaction to prevent stale concurrent changes.
- Requires an attributable administrative reason and appends an integrity-hashed platform audit event in the same transaction as the state change.
- Returns conflict when the tenant changed since the caller's snapshot. Fails closed when grant, step-up, database transaction or audit persistence cannot be established.
- Added unit coverage for the allowed and forbidden transition matrix.

## Remaining acceptance work

- Complete the MAC tenant administration workspace, tenant inventory, provisioning workflow and lifecycle confirmation UX.
- Add authenticated HTTP + MongoDB replica-set integration tests for grant denial, missing/stale step-up, successful transitions, audit atomicity, optimistic-concurrency conflicts and archived-tenant immutability.
- Add tenant lifecycle notification/outbox behavior and operational onboarding progress where required by the canonical acceptance criteria.
- Verify API OpenAPI contract, accessibility, browser end-to-end flows and exact-head CI.
- Reconcile implementation and acceptance evidence with `helloinnovators4/ulms` without blind copying.

## Status rule

This increment advances MAC-001 but does not complete it. No module is promoted to fully implemented and verified until all applicable acceptance gates pass.
