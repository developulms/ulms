# ULMS WP

The official WordPress gateway to the ULMS University Ecosystem.

## Current scope (0.1.0 development package)

- Settings > ULMS WP configuration for an HTTPS ULMS API base URL.
- Administrator-triggered GET request to the fixed `/api/health/live` endpoint.
- Public `[ulms_university]` shortcode for a locally configured institution name.
- Server-side, read-only API v1 transport for the tenant-authorized academic course, academic calendar and admissions intake routes.
- The v1 transport accepts a bearer token and tenant ID per call; it does not persist credentials or expose them to browser JavaScript.
- The backend routes reuse ULMS authentication, tenant-membership and permission guards.

The current settings screen does not yet provide OIDC sign-in or call the protected v1 routes. There are no connected catalogue/admissions/calendar screens, student/lecturer workflows or user session lifecycle in this release. Do not treat the development package as production-ready.

A successful liveness response is not proof of API readiness or end-to-end integration.

## Installation

Copy this directory to `wp-content/plugins/ulms-wp`, then activate **ULMS WP** from the WordPress Plugins screen. Configure it under **Settings > ULMS WP**.

## Tests

Run the static safety smoke tests from this directory:

```sh
node --test tests/smoke.test.mjs
```

Lint PHP files when PHP CLI is available:

```sh
find . -name '*.php' -print0 | xargs -0 -n1 php -l
```

CI also activates the plugin in an isolated WordPress 6.8 environment and checks shortcode rendering, output escaping and settings sanitization.

## Security boundaries

- HTTPS only, TLS verification on, redirects disabled and bounded timeouts/response sizes.
- The connection check sends no credentials.
- Protected v1 requests are GET-only, route-allowlisted and carry bearer/tenant data in request headers.
- Credentials are supplied per call and are not stored by this client.
- WordPress capabilities and nonces protect the admin check action.
- ULMS remains the system of record. No direct database access.
- No OIDC sign-in, user-to-ULMS subject mapping or student/lecturer personal-data workflows are included yet.

See:
- `docs/wordpress/ULMS-WP-PRODUCT-REQUIREMENTS-AND-TECHNICAL-ARCHITECTURE.md`
- `docs/wordpress/ULMS-WP-V1-API-INTEGRATION-CONTRACT.md`
