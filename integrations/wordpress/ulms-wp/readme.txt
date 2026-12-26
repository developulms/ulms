=== ULMS WP ===
Contributors: developulms
Tags: university, education, integration, academic
Requires at least: 6.2
Tested up to: 6.7
Requires PHP: 8.0
Stable tag: 0.1.0
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

Connects WordPress institutional websites to the ULMS University Ecosystem.

== Description ==

ULMS WP is the official WordPress gateway to the ULMS University Ecosystem. The initial foundation release provides secure HTTPS API URL configuration, an administrator-triggered unauthenticated liveness check, and a public institution-name shortcode.

This release does not provide SSO, student records, grade display, admissions submission, course synchronization or production integration.

== Installation ==

1. Upload the ulms-wp directory to /wp-content/plugins/ or install the packaged ZIP.
2. Activate ULMS WP in the Plugins screen.
3. Open Settings > ULMS WP.
4. Enter an HTTPS ULMS API base URL if a compatible API is available.
5. Optionally enter the public institution name.
6. Use the connection check to test the fixed /api/health/live endpoint.

== Shortcode ==

[ulms_university]

Displays the locally configured public institution name. It is not synchronized with the ULMS API.

== Security ==

The initial release sends no credentials and retrieves no personal or academic records. The liveness check verifies TLS, uses a short timeout and does not follow redirects. A successful liveness response is not a readiness or end-to-end test.

== Changelog ==

= 0.1.0 =
* Initial independently testable plugin foundation.
* HTTPS API URL configuration and liveness check.
* Public institution-name shortcode.
