# IAM-001 — Authentication and session lifecycle delivery record

**Date:** 2026-12-20  
**Repository:** developulms/ulms  
**Branch:** `execution/91-module-planned-delivery-20261220`  
**Status:** In progress — not complete

## Delivered increment

- Added a live replica-set HTTP acceptance test for `GET /auth/session`, verifying the authenticated subject and trusted tenant membership list returned by the credential resolver.
- Added live HTTP acceptance for `POST /auth/logout`, verifying the current OIDC token is revoked through durable MongoDB token-revocation storage.
- Verified logout audit evidence is persisted once and repeated logout is idempotent.
- Verified logout fails closed when the trusted principal lacks the token identifier/expiry claims required for revocation.
- Existing implementation uses the trusted OIDC credential resolver and immutable principal snapshot; token revocation is stored durably and checked by the identity directory.

## Remaining acceptance work

- Add end-to-end tests using signed OIDC credentials to prove the actual resolver rejects a revoked token on the next request.
- Verify login/provider issuance, refresh rotation, absolute and idle expiry, session renewal, browser session synchronization and recovery workflows.
- Complete security testing for concurrent logout/revocation, expiry boundaries, cross-subject token replay and token storage/log redaction.
- Add frontend session lifecycle controls and browser E2E coverage.
- Reconcile identity-provider integration and acceptance evidence with `helloinnovators4/ulms`.

## Status rule

This is an HTTP/session-revocation increment, not a complete authentication product. IAM-001 remains In progress until login, refresh, expiry, recovery, actual OIDC revocation enforcement and frontend acceptance gates pass.
