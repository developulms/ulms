# ULMS WP — Versioned API Integration Contract

**Status:** The read-only API v1 routes, WordPress transport, OIDC Authorization Code + PKCE client and initial user-facing portal are implemented on the feature branch. Live identity-provider validation and production integration remain outstanding.

## Design boundary

WordPress is an integration client and presentation layer. The ULMS API remains the authoritative system of record. The plugin must never connect directly to MongoDB or infer permissions from WordPress roles.

## Implemented API v1 routes

| Method | Route | Required permission | Data boundary |
|---|---|---|---|
| GET | /api/v1/academic/courses | academic.course.read | Tenant-scoped academic courses; defaults to active; bounded by service limit |
| GET | /api/v1/academic/calendars | academic.calendar.read | Published tenant academic calendars only; bounded by service limit |
| GET | /api/v1/admissions/intakes | admissions.intake.read | Tenant-scoped intake metadata only; no applicant records |

These controllers delegate to existing ULMS domain services and use the global authentication, tenant and authorization guards. The API independently resolves membership, permissions and revocation through the trusted identity directory.

## Institutional OIDC client

The plugin implements a public-client Authorization Code flow with PKCE S256:

1. It reads the configured issuer's OIDC discovery document over HTTPS and requires an exact issuer match, code response support, authorization-code grant support and HTTPS authorization/token/JWKS endpoints.
2. It creates high-entropy state, nonce and PKCE verifier values. State is stored in a short-lived, single-use transient and bound to an HttpOnly, Secure, SameSite=Lax cookie and the initiating WordPress user session.
3. It sends the browser to the discovered authorization endpoint with response_type=code, code_challenge_method=S256, openid profile email and the configured ULMS API resource/audience.
4. The callback is available only to the authenticated WordPress user who initiated the flow. It validates state and cookie, consumes the transient, exchanges the code over TLS with redirects disabled and supplies the PKCE verifier.
5. It validates the ID-token RS256 signature using the provider JWKS and checks issuer, client audience, nonce, subject, iat, exp and applicable azp/nbf claims.
6. It validates the access-token RS256 signature and requires its subject to match the ID-token subject. The ULMS API independently validates API audience, token revocation, identity-directory membership, tenant selection and route permissions.
7. It maps the exact issuer/subject pair to one existing WordPress user. It does not link by email, create WordPress users automatically or grant ULMS access from WordPress roles.
8. It stores the short-lived access token encrypted using AES-256-GCM with a key derived from the WordPress auth salt. No client secret or refresh token is stored or requested. The user reconnects after token expiry or a salt change.

The WordPress site must use HTTPS. The institution must register a public OIDC client with Authorization Code + PKCE S256 and the exact callback URL displayed in plugin settings. The provider must issue RS256 ID and API access tokens. Configure the API audience/resource to match OIDC_AUDIENCE; configure API OIDC_ISSUER and OIDC_JWKS_URI to match the provider discovery metadata. The provider must issue access tokens containing sub, jti, iat and exp claims. The API's existing OidcCredentialResolver remains authoritative for access-token audience, expiry, revocation and trusted identity-directory resolution.

## User-facing WordPress portal

The [ulms_portal] shortcode provides:
- A prompt to link an institutional identity for an authenticated WordPress user.
- Tenant/workspace selection populated from GET /api/auth/session and stored per WordPress user. Only tenant IDs returned by the authenticated ULMS session are offered. The API verifies actual membership on every request.
- Read-only academic catalogue, published academic calendar and open admissions intake metadata views.
- Server-side API calls only; access tokens never enter browser JavaScript or page output. The plugin calls POST /api/auth/logout on unlink and WordPress logout when the API is reachable, then clears the local access token.
- Allowlisted output fields and no local caching of academic records.

The general portal's admissions section is intake metadata only. A separate [ulms_applicant_portal] supports authenticated self-submission and self-read of applications. A separate [ulms_student_portal] shortcode uses four self-scoped API routes for the authenticated student's own profile, enrollments, eligible offerings and released results. The underlying services resolve the student only from the active subject-to-student identity link and require self-specific permissions. It does not expose another student's records. A separate [ulms_applicant_portal] lists open intake metadata, submits an application using the authenticated subject, and lists only that subject's own applications. ULMS enforces the application window, accepted qualification codes, minimum score and duplicate prevention. Lecturer/staff personal and teaching workflows, attendance, timetable, learning activity, reviewer application records, admissions decisions and audience-filtered announcements are not exposed.

## WordPress transport behavior

- HTTPS-only API base URL; no embedded URL credentials, query string or fragment.
- Fixed route allowlist; GET only.
- Bearer token and tenant ID sent only in request headers.
- TLS verification enabled; redirects disabled; bounded timeout and response size.
- JSON response required; error messages do not echo credentials or upstream response bodies.
- No direct database access and no API credential in the general plugin settings option.

## Validation still required

1. Run the automated WordPress 7.2 and PHP 8.0/8.2/8.4 matrix and the new synthetic RSA/JWKS OIDC integration tests.
2. Validate against a real institutional OIDC provider configured with the required public client, API resource/audience and signing algorithm.
3. Verify the production API's OIDC_ISSUER, OIDC_AUDIENCE, OIDC_JWKS_URI, identity-directory mappings and revocation behavior.
4. Add negative tenant-isolation, permission-denial, revoked-token, expired-token and account-link collision tests.
5. Implement lecturer self-service teaching-assignment APIs only after ULMS adds a trusted subject-to-lecturer mapping, teaching-assignment domain service and explicit permission model. Extend student services only with additional self-scoped APIs and privacy/retention review.
6. Complete security, privacy, accessibility and supported WordPress/PHP compatibility reviews.

The presence of the initial OIDC account-linking flow and student/applicant portals does not mean live institutional provider integration, lecturer functionality, WordPress.org publication or production release is complete.


## Existing ULMS authentication session endpoints used by the plugin

| Method | Route | Purpose |
|---|---|---|
| GET | /api/auth/session | Returns the authenticated subject and verified tenant membership IDs; explicitly allowed without selecting a tenant. |
| POST | /api/auth/logout | Revokes the current authenticated access token through the ULMS token-revocation service. |

The WordPress plugin uses the session endpoint to populate the workspace selector. It does not accept arbitrary tenant IDs from a user as proof of membership. The plugin checks that the session subject matches the previously linked OIDC subject and offers only the returned membership IDs; each subsequent academic API request is still independently authorized by ULMS.

On explicit unlink and WordPress logout, the plugin calls the authenticated ULMS logout endpoint when the token is still valid and the API is reachable, then clears the local encrypted token. The issuer/subject mapping is retained on ordinary WordPress logout so the user can reconnect later; explicit unlink removes the mapping. No refresh token is requested or stored, so a user must authenticate again after access-token expiry.


## Self-scoped student API v1 routes

| Method | Route | Required permission | Data boundary |
|---|---|---|---|
| GET | /api/v1/student/me/profile | people.student.profile.self.read | Only the authenticated subject's linked student profile |
| GET | /api/v1/student/me/enrollments | academic.enrollment.self.read | Only the authenticated student's enrollments |
| GET | /api/v1/student/me/available-offerings | academic.enrollment.self.read | Offerings eligible for the authenticated student |
| GET | /api/v1/student/me/released-results | academic.records.student-released-results.self.read | Only the authenticated student's released result history |

These routes call existing self-service domain methods. No student resource ID is accepted from WordPress; the services resolve the student from the active subject-to-student identity link and active tenant. The WordPress student portal renders a limited allowlist of the student's own profile, enrollment and result fields.

## Applicant self-service API v1 routes

| Method | Route | Required permission | Data boundary |
|---|---|---|---|
| GET | /api/v1/admissions/me/applications | admissions.application.self.read | Only applications belonging to the authenticated applicant subject |
| POST | /api/v1/admissions/applications | admissions.application.submit | Creates an application for the authenticated subject; caller cannot supply applicantSubjectId |

The WordPress applicant portal displays only open intake forms, collects the applicant's name, contact email and prior qualification details, and lists only the current applicant's own applications. The API derives the applicant subject from the verified access token and enforces intake status, application dates, accepted qualification codes, minimum score and duplicate prevention. The WordPress transport has a single constrained POST allowlist entry; all other integration routes remain GET-only.

## Lecturer integration boundary

No lecturer self-scoped teaching-assignment API or trusted subject-to-lecturer resource mapping is currently available in the backend. The WordPress plugin therefore does not infer teaching assignments from WordPress roles or expose tenant-wide staff records as a substitute. A lecturer portal remains blocked until ULMS provides a self-scoped lecturer identity link and APIs for assigned courses, teaching schedules and class workflows with explicit permissions.
