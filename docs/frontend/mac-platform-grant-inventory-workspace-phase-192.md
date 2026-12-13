# MAC platform grant inventory workspace — Phase 192

## Purpose

Connect the existing read-only `GET /platform/mac/grants` API to the Master Admin Console. The endpoint enforces a verified platform administrator identity, recent signed MFA, the active `platform.grant.manage` grant, bounded pagination and integrity-hashed audit evidence.

## Frontend behavior

The new grant inventory panel requests at most 25 records per page, sends the access token only as a bearer header, omits browser credentials, disables caching, cancels stale requests on session/page changes, and validates every record and pagination field before rendering. It exposes previous/next pagination without inventing totals and clears data on restricted or unavailable states. It is read-only and does not create, edit, suspend or revoke grants.

## Acceptance

Frontend contract tests cover valid pages, malformed records, invalid dates, cross-page responses, unbounded pages and pagination boundaries. The panel is integrated into the MAC authorization-policy console and must pass typecheck, production build, unit tests, governance, dependency review and CodeQL.

## Scope

This connects an existing protected platform API. It does not claim that grant mutation, identity-provider lifecycle management or the full ULMS identity and access domain is complete.
