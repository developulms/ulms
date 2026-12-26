# ULMS WP — Versioned API Integration Contract

**Status:** API v1 read-only server routes implemented; WordPress transport implemented; end-user OIDC sign-in and connected feature screens remain in progress.

## Design boundary

WordPress is an integration client and presentation layer. The ULMS API remains the authoritative system of record. The plugin must never connect directly to MongoDB or infer permissions from WordPress roles.

All integration requests use HTTPS and the explicit `/api/v1` route namespace. The API requires a verified bearer credential and an `X-Tenant-ID` membership selection. The existing ULMS authentication guard verifies the credential through the configured trusted OIDC resolver; the tenant guard verifies active membership; route permissions are enforced by the authorization guard and service-level authorization.

The plugin's `ULMS_WP_API_Client::get_v1()` accepts an access token and tenant ID for one request only. It does not store either value. The caller must obtain credentials through the approved OIDC Authorization Code + PKCE flow and must not place tokens in browser JavaScript, URLs, logs, transients or shared options.

## Implemented API v1 routes

| Method | Route | Required permission | Data boundary |
|---|---|---|---|
| GET | `/api/v1/academic/courses` | `academic.course.read` | Tenant-scoped academic courses; defaults to active; bounded by service limit |
| GET | `/api/v1/academic/calendars` | `academic.calendar.read` | Tenant-scoped academic calendars; bounded by service limit |
| GET | `/api/v1/admissions/intakes` | `admissions.intake.read` | Tenant-scoped intake metadata only; no applicant records |

These routes delegate to the existing ULMS domain services. They do not duplicate database access or bypass tenant-aware authorization.

## Explicitly not exposed yet

- Applicant personal data, admission application records or decisions.
- Student profiles, grades, attendance, timetable or learning activity.
- Lecturer and staff personal data.
- Internal announcements and audience-targeted communications.
- Any write or lifecycle-changing operation.

These require purpose-specific scopes, audience filtering, privacy review, consent/retention decisions where applicable, and dedicated end-to-end authorization tests. They must not be exposed by simply reusing broad administrator permissions.

## WordPress transport behavior

- HTTPS-only API base URL; no embedded URL credentials, query string or fragment.
- Fixed route allowlist; GET only.
- Bearer token and tenant ID sent only in request headers.
- TLS verification enabled; redirects disabled; bounded timeout and response size.
- JSON response required; error messages do not echo credentials or upstream response bodies.
- No credential persistence in plugin settings.
- The current settings screen does not yet implement OIDC sign-in or call these protected endpoints. The transport is a server-side integration primitive, not a completed user-facing connection.

## Versioning and compatibility

The API server retains its existing `/api` global prefix. The new integration controllers add explicit `v1` path segments, leaving existing unversioned application routes unchanged. Future breaking changes must use a new major route namespace and must not silently change v1 response semantics.

## Acceptance still required

1. Build OIDC Authorization Code + PKCE sign-in for WordPress with issuer discovery, state/nonce validation, PKCE S256, callback validation, secure token lifecycle and logout/revocation.
2. Bind WordPress users to ULMS verified subjects and institution memberships without treating WordPress administrator status as ULMS authority.
3. Add role-specific, least-privilege catalogue and calendar screens; add admissions intake views only for authorized admissions staff.
4. Add purpose-built public institution data and audience-filtered student/lecturer APIs before rendering public or personal information.
5. Add contract tests, negative tenant-isolation tests, scope-denial tests, token-revocation tests, API compatibility checks and WordPress integration tests.
6. Complete security, privacy, accessibility and supported WordPress/PHP compatibility reviews.

The presence of v1 routes and a transport method does not mean that the full WordPress integration, authentication flow or global release is complete.
