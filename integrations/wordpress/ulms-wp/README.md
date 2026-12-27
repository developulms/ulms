# ULMS University Gateway

**ULMS WP** is the internal project codename. The WordPress.org-facing distribution identity is **ULMS University Gateway** with slug ulms-university-gateway.

## Product modes

ULMS University Gateway has two complementary modes:

- **Standalone WordPress mode:** university publishing features work on an ordinary WordPress site without a ULMS API connection.
- **ULMS integration mode:** WordPress presents public-facing content and authenticated portal entry points while ULMS remains authoritative for identity, academic records, admissions and administrative operations.

The plugin does not connect WordPress directly to MongoDB and does not turn WordPress roles into ULMS permissions.

## Standalone university modules

The standalone module registers four WordPress-native public content types, manageable from the WordPress dashboard and exposed through the block editor/REST API:

- **Announcements** — institutional notices and public communications.
- **Academic programmes** — programme descriptions and public catalogue content.
- **Departments** — faculty/department profile content.
- **University events** — event descriptions with start/end date and time plus venue metadata.

Dynamic Gutenberg blocks are also registered: University Identity, University Announcements, Academic Programmes, University Departments and University Events. They use the same published-only queries and bounded item limits as the shortcodes, with an editor-side item-count control and server-side preview.\n\nShortcodes for public pages:

- [ulms_announcements limit="10"]
- [ulms_programs limit="10"]
- [ulms_departments limit="10"]
- [ulms_events limit="10"]
- [ulms_public_announcements limit="10"] — fetches ULMS's tenant-wide published public notices. A trusted server-side credential provider must be installed through the `ulms_wp_public_api_credentials` filter; this plugin does not store or expose the integration token. The feed is cached for 60 seconds and output is escaped.

The University Identity block and [ulms_university] shortcode display the public institution name and optional tagline configured in plugin settings. The limit is bounded from 1 to 25. Only published content is displayed. Shared Faculty, Programme Level and Event Category taxonomies organize the standalone catalogue and events. Programme editors can set an award/qualification, typical duration and an allowlisted study mode (full time, part time, online or blended). Event metadata is validated on save and public output is escaped. These are local WordPress publishing features; they do not create authoritative student, course-enrolment, timetable or results records in ULMS.

Advanced connected-announcement, lecturer, notification, LTI 1.3, Edu-API and multisite contracts are documented in [ULMS WP Advanced Integration Contracts](../../../docs/wordpress/ULMS-WP-ADVANCED-INTEGRATION-CONTRACTS.md). These are implementation contracts and acceptance gates, not claims of completed integrations or certification.\n\n## Implemented development scope

- WordPress-native configuration for the ULMS HTTPS API URL, institutional OIDC issuer, public OIDC client ID and API audience.
- OIDC discovery and Authorization Code + PKCE (S256) for a public client to link an existing signed-in WordPress account; exact redirect URI is shown in Settings.
- ID-token RS256/JWKS signature, issuer, audience, nonce, time and subject validation.
- RS256 access-token signature and subject binding before linking the WordPress user. ULMS independently verifies access-token audience, revocation, tenant membership and permissions.
- One-to-one mapping of a verified issuer/subject to a WordPress user, reserved atomically; no email-based account linking and no automatic WordPress account creation.
- Short-lived access token encrypted in user metadata with AES-256-GCM and a key derived from the WordPress auth salt. ULMS token revocation is called on unlink and WordPress logout when the API is reachable. No refresh token or client secret is stored; users reconnect after token expiry.
- [ulms_portal] user workflow for linking an institutional identity, retrieving verified memberships from the ULMS session endpoint, selecting only a returned tenant ID and reading permitted academic catalogue, published calendar and open admissions intake metadata.
- [ulms_student_portal] self-service view of the authenticated student's own linked profile, enrollments, eligible course offerings and released result history, using self-specific ULMS permissions.
- [ulms_applicant_portal] self-service submission to open admissions intakes and read-only access to the authenticated applicant's own application history. ULMS enforces intake windows, qualification eligibility and duplicate prevention.
- [ulms_university] public institution-name shortcode.
- Server-side API v1 transport: allowlisted GET routes for academic and self-service data, plus one constrained POST route for applicant self-submission.

The selected tenant ID is only a request selector. ULMS validates actual membership and permission for every request. WordPress roles never grant ULMS permissions. The portal renders only allowlisted fields and does not cache the returned academic data.

## Not yet implemented

- Refresh-token rotation, single logout or provider-initiated logout.
- Lecturer/staff teaching and personal workflows, student attendance, timetable or learning activity.
- Admissions reviewer records, application decisions, applicant provisioning and supporting-document workflows. The applicant portal supports only self-submission and self-read.
- Audience-targeted communications and private announcement feeds, other academic write operations, LTI or Edu-API conformance.
- Live institutional identity-provider validation, production rollout or WordPress.org publication.

The general portal displays admissions intake metadata. The separate applicant portal supports self-submission and self-read only; it does not provide reviewer decisions, applicant provisioning or supporting-document uploads. The WordPress administrator must register a public OIDC client and configure the matching API audience. The ULMS API must be configured with the same issuer and compatible JWKS and audience settings.

## Identity provider registration

Register a **public** OpenID Connect client with:
- Authorization Code grant.
- PKCE S256 required.
- Exact redirect URI shown under Settings > ULMS University Gateway.
- openid profile email scopes.
- RFC 8707 resource support for the configured ULMS API audience, or equivalent provider configuration that issues an API-audience access token.
- RS256-signed ID and access tokens.
- Access tokens containing sub, jti, iat and exp; ULMS also validates issuer, audience, expiry, revocation and identity-directory membership.

Do not configure a client secret in this plugin. The client is public and relies on PKCE. No refresh token is requested.

## Installation and shortcodes

Install the CI ZIP artifact. It installs as **ULMS University Gateway**. Configure Settings > ULMS University Gateway.

- [ulms_university] — locally configured public institution name.
- [ulms_portal] — institutional account linking and read-only catalogue/calendar/intake portal. Place on a page that requires WordPress login.
- [ulms_student_portal] — self-scoped student profile, enrollment, eligible offering and released-result portal. Place on a page that requires WordPress login.
- [ulms_applicant_portal] — submit an application to an open intake and view only your own applications. Place on a page that requires WordPress login.
- [ulms_notifications] — display the authenticated user's own ULMS in-app notifications and unread count, with nonce-protected mark-as-read actions. The page is marked non-cacheable; ULMS enforces recipient and tenant scope.
- [ulms_notification_preferences] — view and update the authenticated user's academic, finance, service and system channel preferences. Saves use a WordPress nonce, verified tenant membership and ULMS optimistic concurrency; essential system in-app notices cannot be disabled.

## Tests

    node --test tests/smoke.test.mjs
    find . -name '*.php' -print0 | xargs -0 -n1 php -l

CI runs PHP lint/static tests on PHP 8.0, 8.2 and 8.4; activates the plugin in an isolated WordPress environment; tests the portal transport; and runs synthetic RSA/JWKS OIDC tests for discovery, PKCE, signature, nonce and access-token subject binding.

## Security boundaries

- HTTPS only, TLS verification, redirects disabled and bounded timeouts/response sizes.
- Authorization Code + PKCE S256, random state and nonce, short-lived single-use transient and HttpOnly/Secure/SameSite=Lax state cookie.
- Verified ID-token and access-token RS256 signatures using provider JWKS.
- User/issuer/subject binding; no email-based matching; no WordPress role-to-ULMS permission mapping.
- AES-256-GCM encrypted access-token storage in user metadata; no refresh token or client secret.
- Tokens sent only in server-side Authorization headers; never in browser JavaScript, URLs, shortcode output or logs.
- Authenticated portal shortcodes send no-cache headers. Exclude pages containing these shortcodes from CDN/full-page caching as an additional safeguard.
- Every protected request includes a tenant selector, which ULMS independently validates against the trusted identity directory and route permission.
- Only allowlisted GET routes and one constrained applicant POST route are exposed; student personal information, released results and admissions applications are restricted to self-scoped API endpoints. The public announcements shortcode requires a trusted server-side integration credential provider and never falls back to an anonymous or visitor token. No lecturer/staff personal records or direct database access.

See the product requirements, versioned API integration contract and Institutional OIDC Setup Guide in docs/wordpress.
