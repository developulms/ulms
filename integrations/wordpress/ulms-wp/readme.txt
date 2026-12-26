=== ULMS University Gateway ===
Contributors: developulms
Tags: university, education, integration, academic
Requires at least: 6.2
Tested up to: 7.2
Requires PHP: 8.0
Stable tag: 0.1.0
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

The WordPress gateway to the ULMS University Ecosystem.

== Description ==

ULMS University Gateway (internal project codename: ULMS WP) provides HTTPS API configuration, an administrator-triggered liveness check, a public institution-name shortcode and a server-side read-only API v1 transport for authorized academic course, calendar and admissions intake requests. The protected transport accepts bearer credentials and tenant IDs per call and does not persist credentials.

The current settings screen does not yet provide OIDC sign-in or user-facing screens for the protected v1 routes. Student/lecturer personal records, admissions applications, grades, attendance and production workflows are not included in this development package.

== Installation ==

1. Upload the packaged ZIP through Plugins > Add New > Upload Plugin.
2. Activate ULMS University Gateway in the Plugins screen.
3. Open Settings > ULMS WP.
4. Enter an HTTPS ULMS API base URL if a compatible API is available.
5. Optionally enter the public institution name.
6. Use the connection check to test the fixed /api/health/live endpoint.

== Shortcode ==

[ulms_university]

Displays the locally configured public institution name. It is not synchronized with the ULMS API.

== Security ==

The liveness check sends no credentials. Protected v1 transport is GET-only, route-allowlisted, tenant-scoped, uses TLS verification, disables redirects and sends bearer credentials only in request headers. This release does not implement OIDC sign-in, token refresh, user session management or personal-data workflows. A successful liveness response is not a readiness or end-to-end test.

== Changelog ==

= 0.1.0 =
* Initial independently testable plugin foundation.
* HTTPS API URL configuration and liveness check.
* Public institution-name shortcode.
* Server-side read-only v1 API transport foundation.
