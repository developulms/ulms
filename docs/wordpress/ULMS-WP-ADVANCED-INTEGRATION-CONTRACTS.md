# ULMS WP — Advanced Integration Contracts and Delivery Plan

**Product:** ULMS University Gateway  
**Scope:** Connected announcements, lecturer services, notifications, LTI 1.3/LTI Advantage, Edu-API and multisite/multi-campus.  
**Status:** Engineering contract for implementation; not a claim that these integrations are deployed, certified or production-ready.

## 1. Non-negotiable system boundaries

- WordPress is the public web and presentation edge.
- ULMS is authoritative for people, institutional membership, academic records, teaching assignments, admissions and operational workflows.
- WordPress must never connect directly to ULMS MongoDB or treat WordPress roles as ULMS permissions.
- Every private API request uses a verified short-lived institutional access token and a tenant selected from the current ULMS membership response.
- ULMS derives the acting subject from the validated token. A browser or plugin must never supply another user's subject/person identifier to self-service endpoints.
- Public cached responses must be explicitly classified as public by ULMS. Private responses are never stored in page/CDN caches.
- All integration writes must be idempotent where retry is possible and produce server-side audit events.

## 2. Connected announcements API

### Required endpoints

| Method and route | Purpose | Permission | Status |
|---|---|---|---|
| GET /api/v1/communications/announcements | Public announcements for the selected institution | communications.announcement.public.read | Backend and WordPress shortcode adapter implemented; credential-provider provisioning pending |
| GET /api/v1/communications/announcements/{announcementId} | One published public announcement | communications.announcement.public.read | Backend detail implemented; direct WordPress detail UI not included |
| GET /api/v1/communications/me/announcements | Audience-targeted announcements for the authenticated subject | communications.announcement.self.read | Planned; not implemented |

The public feed and detail routes are implemented in the WordPress v1 API controller. They derive tenant scope from the verified request context, require the dedicated public-read permission, return only `PUBLIC` + `PUBLISHED` + tenant-wide records, and expose only `id`, `title`, `body` and `publishedAt`. Pagination is bounded offset pagination (limit 1–50; offset 0–10000). The authenticated public-read permission is for the trusted server-side integration, not an anonymous browser credential. The WordPress visitor-facing adapter must wait for a dedicated service-identity/credential design; it must not reuse a visitor's session or expose an integration token in browser code.


The WordPress `[ulms_public_announcements]` shortcode is implemented for the feed. It obtains a short-lived server-side bearer token and tenant ID through the `ulms_wp_public_api_credentials` filter, sends the request only from PHP, escapes returned fields and caches only the public feed for 60 seconds. The plugin does not persist the integration credential. Each deployment must supply a provider backed by its secret manager or another approved server-side credential broker; without one, the shortcode fails closed and renders no feed. Provisioning and rotation of that service identity remain deployment work.

The public routes return only records explicitly published for public distribution. The self route derives the subject from the access token and filters by current tenant membership, audience rules, effective dates and withdrawal state.

### Response envelope

~~~json
{
  "data": [
    {
      "id": "opaque-id",
      "title": "Academic calendar update",
      "summary": "The published summary",
      "body": "Sanitized rich text or structured blocks",
      "publishedAt": "2026-10-01T08:00:00Z",
      "effectiveFrom": "2026-10-01T08:00:00Z",
      "effectiveUntil": null,
      "category": "academic",
      "audience": "public",
      "url": "https://institution.example/notice"
    }
  ],
  "meta": {
    "nextCursor": null,
    "tenantId": "verified-tenant"
  }
}
~~~

The server must not include private audience membership, internal notes, recipient lists or delivery metadata in public responses. Pagination is bounded and must not allow unbounded scans. The WordPress adapter validates every field, escapes output, uses allowlisted URL schemes and avoids caching audience-targeted results.

### Required backend tests

- A public query cannot return draft, scheduled, withdrawn or audience-restricted notices.
- A tenant-A token cannot read tenant-B notices.
- The self endpoint ignores caller-supplied subject IDs and derives identity from the validated token.
- Effective date, expiry, withdrawal and pagination boundaries are enforced.
- All create/update/publish/withdraw operations emit audit events in the owning ULMS service.

## 3. Lecturer self-service

Lecturer portal work must not proceed by guessing lecturer IDs or exposing tenant-wide staff records. Before the WordPress portal is enabled, ULMS must implement and verify a trusted identity-to-person-to-lecturer assignment mapping.

### Required endpoints

| Method and route | Purpose | Permission |
|---|---|---|
| GET /api/v1/lecturer/me/profile | Lecturer's own profile | people.lecturer.profile.self.read |
| GET /api/v1/lecturer/me/teaching-assignments | Current and historical assignments | academic.teaching-assignment.self.read |
| GET /api/v1/lecturer/me/timetable | Lecturer's own timetable | academic.timetable.lecturer-self.read |
| GET /api/v1/lecturer/me/courses | Courses assigned to the lecturer | academic.course.lecturer-self.read |
| GET /api/v1/lecturer/me/announcements | Notices targeted to lecturer | communications.announcement.self.read |

Every endpoint derives lecturer identity from server-side identity links and active tenant membership. No route accepts a caller-selected lecturer/person ID. Missing, ambiguous, expired or conflicting identity mappings fail closed and are audited.

Future grade entry, attendance, assessment and course-content writes require separate permission design, approval workflows, immutable audit events and anti-forgery/idempotency controls. They are not included in this read-only portal contract.

## 4. Notifications

Notifications are delivery requests, not a new identity or permissions authority.

- ULMS owns recipient selection, consent, preferences, delivery policy and event provenance.
- WordPress may display an in-site notification badge or submit an approved notification preference change only through a dedicated API.
- Email, SMS, push and messaging-provider credentials remain in ULMS or a managed secret service, never in WordPress options or browser code.
- Delivery uses an outbox/queue with idempotency keys, retry limits, dead-letter handling and delivery audit.
- A notification payload contains only the minimum content required; sensitive academic results should link to an authenticated ULMS page rather than appear in email or push text.

Existing ULMS API routes include GET /api/v1/notifications/me, PATCH /api/v1/notifications/me/{notificationId}/read, GET /api/v1/notifications/preferences/me and PUT /api/v1/notifications/preferences/me. The WordPress plugin now integrates the authenticated notification list and self-scoped mark-as-read action. The WordPress [ulms_notification_preferences] shortcode now reads and updates the authenticated user's category/channel matrix. Updates include the ULMS updatedAt version for optimistic concurrency; the system in-app channel remains mandatory. Both require self-scoped permissions and tenant checks.

## 5. LTI 1.3 / LTI Advantage

The plugin should integrate with an LTI platform/tool provider only after ULMS defines the authoritative course, user, role and deployment mapping.

Required protocol controls:
- OIDC login initiation with registered client, issuer, login hint and target link URI validation.
- Signed JWT launch verification using registered platform JWKS, iss, aud, azp, nonce, exp, iat, deployment_id, message_type, version and target-link claims.
- State/nonce one-time use, replay protection and exact redirect URI validation.
- Platform key rotation and bounded JWKS caching.
- Role and context claims mapped to ULMS permissions server-side; never trust WordPress role names.
- Deep Linking and Assignment and Grade Services only when separately scoped and audited.
- No launch JWT, bearer token, private key or grade data in URLs, logs or persistent WordPress options.

Before release, run the official 1EdTech conformance test suite for each claimed LTI 1.3/LTI Advantage service. Until then the product must say integration under development, not LTI certified.

## 6. 1EdTech Edu-API interoperability

Edu-API is an interoperability boundary, not a shortcut around ULMS authorization. Implement a separately versioned adapter with:
- Published, versioned schemas and supported profile declarations.
- Institution, person, course, course offering, class and academic-session mappings.
- Stable opaque identifiers and documented identifier lifecycle.
- Explicit tenant boundary and authorization scopes.
- Validation of inbound and outbound payloads against the selected Edu-API release.
- Cursor pagination, idempotent imports, conflict resolution and audit trails.
- Contract tests using conformance fixtures and documented unsupported fields.

Do not claim Edu-API conformance until the exact release/profile and required conformance tests have passed.

## 7. Multisite and multi-campus

Network activation must not implicitly link all sites to one tenant or share user identity tokens across sites.

Required design:
- Network-level defaults may define approved API host and OIDC issuer, but each site has an explicit tenant binding.
- Site-specific institution/campus IDs must be verified against connected tenant membership and a server-side campus registry.
- Per-site settings are network-admin controlled where policy requires; site admins cannot override issuer, API host, audience or credential/security settings.
- User identity links and encrypted tokens are scoped to the WordPress network and site policy, with explicit unlink and deletion behavior.
- No cross-site token or transient sharing unless the identity architecture explicitly supports it.
- Network activation/deactivation, site creation/deletion, domain mapping and tenant reassignment require lifecycle hooks and audit events.
- Site deletion must not delete ULMS records; it only removes local bindings and revokes local sessions where possible.
- Add multisite-specific tests for isolation, capability checks, site switching, tenant reassignment and cleanup.

Do not enable multisite mode until all isolation tests pass.

## 8. WordPress adapter requirements

- Use wp_safe_remote_get / wp_safe_remote_post, HTTPS, TLS verification, bounded timeouts and response sizes, no redirects and strict host validation.
- Keep credentials and private tokens server-side; never place them in script localization, block attributes, HTML, URLs or logs.
- Validate upstream JSON structure and types before rendering.
- Escape all output contextually and sanitize rich text through a documented allowlist.
- Add short cache lifetimes only for explicitly public data. Never cache private portal pages or audience-targeted content.
- Map upstream error codes to non-sensitive user messages; retain correlation IDs, not tokens or personal data, in diagnostics.
- Use capability checks and nonces for every state-changing WordPress admin action.

## 9. Delivery order and acceptance gates

1. Backend announcements contract and tenant/audience security tests.
2. WordPress connected announcements adapter and cache/error tests.
3. Lecturer identity mapping and self-scoped backend APIs.
4. Lecturer portal read-only integration and cross-tenant tests.
5. Notification preference UI and provider/outbox abstraction.
6. LTI 1.3 login/launch foundation, then separately scoped Advantage services.
7. Edu-API adapter with schema and conformance fixtures.
8. Multisite/multi-campus architecture and isolation tests.
9. Accessibility, performance, compatibility and security review across the complete release candidate.

A module is not complete because its UI exists. It is complete only when the owning backend contract, authorization tests, WordPress integration tests, documentation and release checks pass.
