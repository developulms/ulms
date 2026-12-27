=== ULMS University Gateway ===
Contributors: developulms
Tags: university, education, integration, academic
Requires at least: 6.2
Tested up to: 7.2
Requires PHP: 8.0
Stable tag: 0.1.0
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

Publish university website content independently in WordPress and connect institutional portals to the ULMS University Ecosystem.

== Description ==

ULMS University Gateway provides standalone university announcements, programmes, departments and events; five dynamic Gutenberg blocks; public shortcodes; structured programme metadata; and configurable university identity. When connected, it provides institutional OIDC Authorization Code + PKCE account linking, tenant-selected academic catalogue, calendar and admissions-intake views, self-scoped student and applicant portals, notifications and notification preferences. ULMS remains authoritative for identity, tenant membership, permissions and academic records.

== Installation ==

1. Upload the packaged ZIP through Plugins > Add New > Upload Plugin.
2. Activate ULMS University Gateway.
3. Open Settings > ULMS University Gateway and configure the HTTPS ULMS API URL, OIDC issuer, public client ID and ULMS API audience.
4. Register a public OIDC client with Authorization Code + PKCE S256 and the exact redirect URI shown in the settings page.
5. Configure the ULMS API verifier with the matching issuer, audience and provider JWKS URI.
6. Add [ulms_portal] to a WordPress page restricted to signed-in users. Add [ulms_student_portal] to a student page to show only the authenticated student's own linked profile, enrollments, eligible offerings and released results. Add [ulms_applicant_portal] to allow an authenticated applicant to submit to an open intake and view only their own applications. Add [ulms_notifications] and [ulms_notification_preferences] for authenticated notification inbox and channel preferences. For the ULMS public announcement feed, configure a server-side provider for the `ulms_wp_public_api_credentials` filter and add [ulms_public_announcements limit="10"].

== Shortcodes ==

[ulms_university]

Displays the locally configured public institution name.

[ulms_portal]

Allows a signed-in WordPress user to link an institutional identity and view authorized academic catalogue, published calendar and open admissions intake metadata. ULMS supplies the authenticated user's verified tenant memberships and verifies tenant membership and permissions for each API request.

[ulms_student_portal]

Displays only the authenticated student's own linked profile, enrollments, eligible offerings and released results, subject to self-specific ULMS permissions.

[ulms_applicant_portal]

Allows an authenticated applicant to submit to an open intake and view only their own applications. ULMS validates the applicant identity, intake window and qualification requirements.

[ulms_announcements], [ulms_programs], [ulms_departments] and [ulms_events]

Display published standalone university website content. These modules use WordPress content and do not create authoritative ULMS academic or student records.

[ulms_notifications]

Displays the authenticated user's own ULMS in-app notifications and unread count, with nonce-protected mark-as-read actions. The page must not be cached.

[ulms_notification_preferences]

Displays and updates the authenticated user's academic, finance, service and system notification channels. Updates are tenant-bound and use ULMS optimistic concurrency. Essential system in-app notices cannot be disabled.

[ulms_public_announcements]

Displays published tenant-wide public announcements from ULMS. Requires a trusted server-side credential provider registered through the `ulms_wp_public_api_credentials` filter. The credential is not stored in plugin options or sent to browser code. The public feed is cached for 60 seconds.

== Security ==

The plugin is a public OIDC client and does not accept a client secret or request a refresh token. It uses PKCE S256, state and nonce, validates RS256 signatures and binds the access-token subject to the verified ID-token subject. Access tokens are encrypted at rest using AES-256-GCM and sent only in server-side API request headers. ULMS token revocation is requested on unlink and WordPress logout when the API is reachable. No WordPress role grants ULMS access.

The general portal exposes read-only catalogue, published calendar and open admissions intake metadata. The separate student portal exposes only self-scoped student profile, enrollment and released-result views through ULMS permissions. It does not expose other students' records, lecturer/staff personal records, reviewer application records or admissions decisions. Applicant submissions are limited to the authenticated user's own application. Production use requires a live institutional identity-provider and ULMS API configuration plus security and privacy review.

== Changelog ==

= 0.1.0 =
* Initial independently testable plugin foundation.
* Institutional OIDC Authorization Code + PKCE account linking and signed-token verification.
* Self-scoped student profile, enrollment and released-results portal.
* Applicant self-service application submission and application history.
* Secure WordPress user-to-institutional-subject linking.
* Tenant-selected read-only catalogue, calendar and admissions intake portal.
* Public institution-name shortcode.
* Standalone university announcements, programmes, departments and events.
* Dynamic Gutenberg blocks and structured programme metadata.
* Authenticated notification inbox, mark-as-read action and communication preference portal.
* Connected public announcements shortcode with a server-side credential-provider boundary.
