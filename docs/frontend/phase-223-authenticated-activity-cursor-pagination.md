# Phase 223 — Authenticated Activity cursor pagination

Date: 18 December 2026  
Status: Implemented on a pull-request branch; CI and integration verification pending.

## Scope

Extend the authenticated subject/tenant Activity base slice with bounded, stable continuation while preserving its privacy boundary. This is a whole-frontend lifecycle improvement, not a claim that the complete 91-module ecosystem is operational.

## Implementation

- `GET /activity/me` accepts `limit` and an opaque `cursor`; page size remains bounded to 1–50 and defaults to 25.
- Cursor values are bounded, base64url-decoded and validated as a canonical ISO timestamp plus a non-empty event ID.
- Keyset continuation uses the existing descending `occurredAt, _id` sort. The migration 0039 index already covers `tenantId, subjectId, occurredAt, _id`.
- Tenant scope continues to be applied by `TenantMongoCollectionFactory`; the service additionally binds every query to the verified context subject. A cursor cannot supply tenant or subject identity.
- The service fetches at most page-size + 1 records to determine whether another page exists, returning a continuation cursor only when needed.
- The Activity workspace validates `nextCursor`, appends deduplicated rows, exposes a Load more action, and clears pagination state on tenant changes or session expiry. Existing shared API-client tenant-context abort behavior cancels outstanding tenant-scoped GET requests.
- OpenAPI query metadata documents the page size and continuation token.

## Tests added/updated

- Default and bounded page behavior.
- Stable same-timestamp ordering using the event ID tie-breaker.
- Cursor continuation query boundary.
- Invalid/oversized cursor and invalid page-size rejection.
- Tenant/subject-scoped query and missing tenant-context rejection.

## Acceptance still required

- Full frozen-lockfile CI, workspace typecheck/build and CodeQL.
- MongoDB replica-set integration test of adjacent pages with duplicate timestamps and inserts between page requests.
- Authenticated browser test for load-more, refresh, tenant switch and session expiry.
- Deployed cross-subject and cross-tenant denial tests.
- Historical backfill and retention policy.
- Production authenticated acceptance is still required; this PR does not assert live deployment readiness.
