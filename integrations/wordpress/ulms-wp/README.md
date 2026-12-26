# ULMS WP

Initial WordPress plugin foundation for the ULMS University Ecosystem.

## Current scope (0.1.0)

- Settings > ULMS WP configuration for an HTTPS API base URL.
- Administrator-triggered GET request to the fixed `/api/health/live` path.
- Public `[ulms_university]` shortcode for a locally configured institution name.
- No credentials, student records or academic data are handled.

A successful liveness response is not proof of API readiness or a complete ULMS integration.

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

## Security boundaries

- HTTPS only, TLS verification on, redirects disabled and five-second timeout.
- The connection check sends no credentials.
- WordPress capabilities and nonces protect the admin check action.
- ULMS remains the system of record. No direct database access.
- No student/lecturer SSO or academic workflows are included in this foundation.

See `docs/wordpress/ULMS-WP-PRODUCT-REQUIREMENTS-AND-TECHNICAL-ARCHITECTURE.md`.
