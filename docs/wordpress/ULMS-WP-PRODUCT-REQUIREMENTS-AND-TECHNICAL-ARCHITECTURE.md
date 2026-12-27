# ULMS WP — Product Requirements and Technical Architecture Specification

**Version:** 0.1.0 (initial foundation specification)  
**Status:** Proposed baseline for implementation; not a production-ready integration contract.  
**Product:** ULMS WP  
**Tagline:** One Connected University Ecosystem.

## 1. Product vision

ULMS WP connects institutional WordPress websites to the University Learning Management System ecosystem. WordPress remains the public content and presentation layer; ULMS remains authoritative for university identity, academic and operational records.

## 2. Goals

- Provide a secure, maintainable WordPress plugin with an independently useful core.
- Connect to an institution-authorized ULMS API endpoint over HTTPS.
- Provide administrators with explicit connection configuration and a safe connection-health check.
- Offer public institutional identity/presentation components without inventing or exposing private academic data.
- Establish extension points for future academic, student, lecturer and interoperability modules.
- Support ordinary WordPress installations and evolve toward multisite compatibility.
- Meet WordPress coding, security, accessibility, privacy and internationalization expectations.

## 3. Non-goals for the initial release

- Reimplementing the ULMS application inside WordPress.
- Direct WordPress-to-MongoDB access.
- Storing student records, grades, credentials or sensitive academic data in WordPress.
- Claiming working SSO, admissions submission, grade display, LTI, Edu-API or OneRoster before the relevant backend/API and security work exists.
- Provisioning infrastructure or managing provider credentials.
- Automatic publication or modification of the ULMS public WordPress.com portal.

## 4. Personas

- Visitor/prospective student: consumes public institution information.
- Student: authenticates through institutional identity and accesses authorized services.
- Lecturer: accesses authorized teaching services.
- Institutional administrator: manages permitted institutional configuration and public content.
- WordPress administrator: installs/configures plugin and diagnoses connectivity; does not gain ULMS academic privileges by default.

## 5. Functional requirements

### FR-01 Installation and lifecycle
- Install as a standard WordPress plugin.
- Activate/deactivate without destructive side effects.
- Uninstall removes plugin-owned options only when explicitly configured; never delete ULMS data.
- No external executable code download.

### FR-02 Connection settings
- Configure an ULMS API base URL.
- Require HTTPS except for explicitly controlled local development environments (not enabled by default).
- Validate URL syntax, reject embedded credentials and query/fragment components.
- Save settings using WordPress Settings API and sanitize callbacks.
- Do not accept API secrets in this first release.

### FR-03 Health check
- Administrator-triggered check only.
- Send a bounded HTTPS GET to the documented liveness endpoint `/api/health/live`.
- Use TLS verification, short timeout, no redirects, no credential forwarding.
- Show a coarse success/failure state and safe diagnostic; never expose response bodies, tokens or server secrets.
- A liveness result does not prove database readiness, tenant authorization or application workflow readiness.

### FR-04 Public institutional display
- Provide a shortcode `[ulms_university]` that displays a locally configured public institution name.
- Escape all output.
- Return an empty string when no name is configured.
- Do not imply that this local display is synchronized with ULMS.

### FR-05 Extensibility
- Keep API client, admin settings and presentation separated.
- Define versioned internal interfaces for future modules.
- Future modules must use least-privilege API scopes and tenant-aware server-side authorization.

## 6. Security and privacy requirements

- WordPress capability checks on every privileged operation.
- Nonces on state-changing admin actions; nonces are CSRF mitigations, not authorization.
- Validate and sanitize inputs; escape output at render time.
- HTTPS only by default, TLS certificate verification enabled.
- No secrets in source control, frontend assets, HTML, logs or URLs.
- No direct database access to ULMS.
- Tenant identity must be established and enforced by the ULMS backend, not trusted from arbitrary WordPress input.
- Health check must not forward authentication credentials.
- Minimal local data collection.
- No telemetry or analytics in initial release.
- Provide privacy documentation before enabling personal-data flows.
- Follow WordPress plugin security and directory requirements.

## 7. Proposed system architecture

**WordPress layer:** plugin bootstrap, admin settings, shortcode/blocks, localization and lifecycle hooks.  
**Integration layer:** HTTPS API client, health check, cache policy, future authentication and webhook modules.  
**ULMS layer:** API gateway, identity provider, tenant authorization, domain services, audit and authoritative database.  
**MAC layer:** infrastructure deployment and operations; not called directly by the WordPress plugin.

The plugin must never call MongoDB or privileged MAC deployment operations.

## 8. API contract assumptions

Initial health request:
- Method: GET
- Path: `/api/health/live`
- Authentication: none
- Expected: successful 2xx response from a liveness endpoint
- Redirects: disabled
- Timeout: 5 seconds
- TLS verification: enabled

This is a liveness probe only. It does not establish readiness. Future API contracts must be versioned (for example, `/api/v1/`), documented with OpenAPI, tenant-scoped, authenticated and permission-checked. Endpoint existence and exact response contract must be verified against the deployed API before claiming live compatibility.

## 9. UX requirements

- WordPress-native admin settings page.
- Clear disconnected/connected/unknown states.
- No misleading green status from an unverified URL or cached response.
- Actionable but non-sensitive error messages.
- Public shortcode must not expose configuration or secrets.
- Accessible labels, keyboard operation and translation-ready strings.

## 10. Compatibility

- Declare a conservative minimum WordPress and PHP version after CI verification.
- Use WordPress APIs rather than direct SQL.
- Avoid theme dependencies and frontend frameworks.
- Test current supported WordPress/PHP versions before directory submission.
- Multisite support is a later explicit acceptance item, not assumed.

## 11. Quality and release gates

- PHP syntax lint passes for all PHP files.
- Automated tests cover URL validation, endpoint construction, timeout/TLS/no-redirect policy, output escaping and no-secret behavior.
- WordPress coding standards and static analysis are run.
- Integration tests run against a disposable WordPress instance and a mock ULMS API.
- Security review covers SSRF, redirects, DNS/IP edge cases, authorization, CSRF, XSS, secret leakage and tenant confusion.
- Package contains no development artifacts or secrets.
- Release notes and installation/rollback instructions exist.
- WordPress.org policy and trademark review completed before submission.

## 12. Acceptance criteria for foundation release

- Plugin has valid metadata and activates without fatal errors on a supported WordPress/PHP test environment.
- Admin can save a valid HTTPS API URL.
- Invalid URL, non-HTTPS URL and embedded credentials are rejected.
- Health check only calls the fixed liveness path on the configured HTTPS host, with TLS verification, timeout and redirects disabled.
- Shortcode output is escaped and blank when institution name is absent.
- No API secret or student data is stored or exposed.
- Automated tests and PHP lint pass.

## 13. Risks and dependencies

- ULMS API deployment and stable versioned API contracts are prerequisites for real integration.
- Institutional OIDC and tenant-scoped authorization must be validated against a real institutional provider before student/applicant data workflows are used in production. The development branch includes initial self-scoped student and applicant workflows; lecturer services remain blocked by the missing trusted staff identity mapping and teaching-assignment APIs.
- WordPress.com plan restrictions may prevent plugin installation on the existing ULMS portal.
- WordPress.org plugin slug and trademark clearance remain pending.
- Edu-API/LTI/OneRoster conformance requires separate implementation and testing.

## 14. Decisions

| Topic | Current decision |
|---|---|
| Product positioning | WordPress gateway to the full ULMS ecosystem |
| System of record | ULMS backend |
| Initial plugin scope | Secure connection configuration, liveness check, public institution shortcode |
| API access | HTTPS only; no database connection |
| Credentials | No credential entry in initial release |
| Licensing | GPL-2.0-or-later proposed; verify repository license |
| Distribution | WordPress.org candidate after policy/security review |
| Production use | Not authorized by this specification |


## WordPress.org distribution identity

The internal project codename remains **ULMS WP**. WordPress.org Plugin Check flags the restricted term “WP” in public plugin names and slugs. The compliant directory-facing identity is therefore **ULMS University Gateway**, with slug `ulms-university-gateway`. The source directory may retain its internal repository path `integrations/wordpress/ulms-wp`; the distributable ZIP must contain the plugin under the compliant `ulms-university-gateway/` directory. This is a distribution-compliance distinction, not a change to the wider ULMS brand.


## Implementation addendum — authenticated WordPress portal

The feature branch now includes an initial public OIDC client and a user-facing WordPress portal beyond the original connection-only foundation. The plugin implements Authorization Code + PKCE S256, OIDC discovery, RS256/JWKS ID-token validation, access-token signature and subject binding, issuer/subject mapping to an existing WordPress user, and AES-256-GCM encryption of short-lived access tokens in user metadata. The plugin requests a resource/audience matching the ULMS API verifier. The API continues to enforce access-token audience, revocation, trusted identity-directory membership, tenant membership and route permissions.

The [ulms_portal] shortcode offers tenant-selected read-only academic catalogue, published calendar and open admissions-intake metadata. The selected tenant identifier is untrusted input and is validated by the ULMS API on every request. No WordPress role grants ULMS access.

This implementation does not yet provide refresh tokens, single logout, lecturer/staff teaching and personal workflows, student attendance/timetable/learning activity, admissions reviewer decisions, applicant provisioning, supporting-document workflows or audience-targeted announcements. The applicant portal now supports authenticated self-submission to open intakes and self-read of the user's own application history through the existing admissions service. A separate student shortcode now exposes only the authenticated student's own linked profile, enrollments, eligible offerings and released result history through existing self-scoped ULMS services and permissions. Live institutional provider configuration and end-to-end validation are release prerequisites.
