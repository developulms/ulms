# ULMS WordPress Ecosystem Strategy and Global Technical Research

**Status:** Research and architecture direction; not a release or conformance claim  
**Product:** ULMS University Gateway  
**Positioning:** One Connected University Ecosystem

## 1. Executive decision

Build one WordPress plugin with two complementary modes:

1. **Standalone university publishing and engagement:** works on a normal WordPress installation without a ULMS backend. It provides university-oriented content types, blocks, shortcodes and public publishing workflows.
2. **Connected institutional gateway:** securely connects a university website to a ULMS tenant and exposes only approved, tenant-scoped services.

These are two modes of the same plugin, sharing a stable domain model, admin experience, security foundation and release process.

WordPress is the public presentation and content edge. ULMS remains authoritative for institutional identity, admissions applications, student records, enrolments, teaching operations, grades/results, finance, permissions and audit records. WordPress must never connect directly to the ULMS MongoDB database.

## 2. Global market and competitor investigation

The WordPress education market already has mature course-authoring and course-commerce plugins. ULMS should not enter as a generic clone.

| Product / category | Publicly documented strengths | Strategic implication |
|---|---|---|
| Tutor LMS | Course authoring, quizzes, reports and online-course marketplace | Avoid competing feature-for-feature on course selling as the initial differentiator. |
| LifterLMS | Courses, lessons, quizzes, learner progress, memberships, certificates and extensions | Course delivery is mature; ULMS should offer an institution-wide gateway and source-of-truth architecture. |
| LearnDash | Course/lesson/topic/quiz authoring, learner progress, certificates and reports | Do not promise a complete WordPress-native LMS unless separately funded and architected. |
| Edwiser Bridge | WordPress–Moodle integration, course/user synchronization and commerce workflows | Integration is a proven category; ULMS can differentiate through broader university operations, tenant isolation and higher-education standards. |
| Moodle web services | Formal external web-service framework for external applications | Treat Moodle as a potential interoperability peer, not the only backend ULMS can connect to. |

The competitive opportunity is **a university website gateway into a wider institutional operating system**, with an independently useful standalone mode. This is a strategic differentiation hypothesis, not a claim that no competitor offers similar individual features.

## 3. Standards and interoperability direction

### 3.1 LTI 1.3 and LTI Advantage

LTI 1.3 is a platform-to-tool integration standard built around OpenID Connect and OAuth 2.0. LTI Advantage adds services for deeper integrations, including assignment/grade and roster-related use cases depending on selected services and conformance profile.

ULMS direction:
- Choose platform and/or tool roles deliberately; do not assume the WordPress plugin is automatically both.
- Keep registration, deployment, client identifiers, key sets, redirect URIs, nonce/state, message validation, issuer/audience checks and service scopes explicit.
- Separate LTI launches from ordinary WordPress login and from ULMS institutional OIDC account linking.
- Test replay, key rotation, invalid issuer/audience, expired tokens, nonce, state, deployment and role claims.
- Do not claim LTI Advantage conformance without the relevant 1EdTech conformance testing/certification process.

### 3.2 Edu-API

Edu-API 1.0 defines a higher-education vocabulary and REST exchange approach for institutional entities including persons, organizations, academic sessions, course offerings and enrolments. Its REST security model requires OAuth 2.0 client credentials.

ULMS direction:
- Map ULMS domain entities to Edu-API models through an explicit adapter, not by renaming internal database fields.
- Use pseudonymous interoperability identifiers; do not put personally identifying data into sourcedId values.
- Treat ULMS as provider for data it owns and as consumer only where another institution-approved source is authoritative.
- Implement read scopes, tenant filters, paging, dateLastModified reconciliation, idempotency and audit.
- Keep Edu-API distinct from LTI: Edu-API exchanges institutional data; LTI launches and integrates learning tools.

### 3.3 Other interoperability targets

Evaluate OneRoster where K–12 or mixed education partners require it; SCIM where institutional provisioning is required; OpenID Connect for identity federation; and standards-based calendar feeds for public events. Do not claim conformance before implementation and testing.

## 4. Recommended product architecture

### 4.1 WordPress plugin layers

1. Core bootstrap: dependency checks, activation/deactivation, migrations, feature registration, health diagnostics and uninstall policy.
2. Standalone university content: announcements, academic programmes, departments/faculties, events, university identity and public catalogue content.
3. Presentation: dynamic Gutenberg blocks, shortcodes, accessible templates and theme-compatible output.
4. Connection manager: API base URL, institution/tenant identifier, health checks, integration status, connection test and clear failure states.
5. Identity adapter: OIDC account linking initially; full SSO only after a separately designed, tested and documented identity-broker flow.
6. API client: versioned allowlisted routes, TLS-only requests, bounded timeouts, response validation, safe retries and structured error mapping.
7. Credential provider interface: server-side secret manager or broker; never expose credentials in browser markup, REST responses, block attributes, JavaScript localization or logs.
8. Domain adapters: announcements, public catalogue, events, notifications, applicant/student self-service and lecturer services, enabled only when backend contracts and permissions exist.
9. Interoperability adapters: LTI 1.3, Edu-API and future standards as isolated modules.
10. Observability and privacy: opt-in diagnostics, redacted logs, health checks, data export/erase integration where applicable and explicit remote-data disclosures.

### 4.2 System-of-record boundary

| Data or capability | Authoritative system | WordPress responsibility |
|---|---|---|
| Public pages, news/editorial content, marketing | WordPress | Own and publish |
| Public programme descriptions and events | Institution-selected authority | Display a clearly labelled local copy or live ULMS feed; define ownership per field |
| Institutional identity | Institutional IdP / ULMS identity service | Initiate approved login/account-link flow; never infer ULMS permissions from WP roles |
| Admissions applications and status | ULMS | Present self-scoped workflows; do not duplicate authoritative records |
| Student profile, enrolment, grades/results | ULMS | Display only the authenticated user's permitted data |
| Lecturer teaching data | ULMS | Require trusted lecturer mapping and self-scoped APIs |
| Notifications and preferences | ULMS | Display inbox and manage preferences through authorized endpoints |
| Audit, tenant, permissions, finance | ULMS | Never become authoritative in WordPress |

### 4.3 Integration security

- Use HTTPS and validate the expected remote host.
- Validate configured URLs to mitigate SSRF; reject loopback, link-local, private-network and metadata-service targets unless explicitly supported through safe deployment configuration.
- Use least-privilege, tenant-bound service identities and short-lived credentials where available.
- Keep integration credentials server-side; rotate and revoke through the credential broker.
- Use WordPress capabilities for local admin authorization. A nonce mitigates CSRF but is not authentication or authorization.
- Sanitize and validate input; escape output in its final rendering context.
- Use permission callbacks for custom REST routes and verify object-level ownership/tenant membership on every sensitive operation.
- Never cache private user-specific data in shared page caches. Public cache keys must include tenant and representation dimensions.
- Apply bounded timeouts, response-size limits, rate limiting, circuit breakers and safe failure states.
- Redact tokens, PII and sensitive response bodies from logs.
- Require opt-in for optional telemetry and disclose all external data transfers.

## 5. WordPress platform and distribution requirements

### WordPress.org distribution

Prepare for the WordPress.org Plugin Directory; GitHub alone is not the public distribution channel.

Required work:
- GPL-compatible licensing for plugin code, assets and bundled dependencies; GPLv2-or-later is the recommended baseline.
- Human-readable source and transparent build instructions.
- Complete and accurate readme.txt, tested WordPress/PHP compatibility headers, stable release archive, screenshots and assets.
- No unauthorized external tracking, hidden service calls, injected public-site credits or third-party update mechanism.
- Clear disclosure of remote services, data collected, destinations, purpose, terms and privacy policy.
- No artificial feature gating of functionality built into the free plugin.
- No arbitrary code execution, remote executable payloads, plugin/theme installer behavior or obfuscated code.
- Manual directory review and ongoing support/maintenance after submission.

WordPress.org is a distribution and trust channel, not just a ZIP host. Do not submit until the plugin is complete, reviewed and release-tested.

### WordPress.com compatibility

WordPress.com currently permits plugin installation on paid plans (Personal, Premium, Business and Commerce); Free sites do not permit third-party plugin installation. Therefore:
- Keep the plugin compatible with WordPress core and managed WordPress hosting.
- Do not make a paid WordPress.com upgrade part of installation.
- The current ULMS WordPress.com Free portal cannot install the plugin unless its plan changes; continue development on local, self-hosted or plugin-enabled staging environments.
- Do not change the user's plan or publish the portal as part of development.

### Multisite

WordPress Multisite is a network of site instances with separate per-site content tables and a shared user table. It is not equivalent to ULMS multi-tenancy.

Design for:
- Per-site configuration and tenant binding by default.
- Explicit network activation behavior and super-admin-only network settings.
- No accidental cross-site credential sharing.
- Separate cache namespaces, scheduled jobs, content ownership and uninstall behavior.
- Tests for site switching, network activation, tenant mismatch, shared users, domain mapping and deactivation.
- One WordPress site per campus/institution may be the simplest first deployment; network-wide federation can follow after isolation is proven.

## 6. Product roadmap and workstreams

### Track A — Standalone university toolkit
- University identity/settings.
- Announcements, programmes, departments and events.
- Gutenberg blocks and shortcodes.
- Structured fields, taxonomies, accessibility, localization and import/export.
- Optional editorial workflows and reusable page patterns.
- Public content schemas and stable REST endpoints.

### Track B — ULMS connected gateway
- Secure connection manager and health checks.
- Tenant-bound public catalogue and announcement feed.
- Institutional identity linking and explicit SSO roadmap.
- Applicant and student self-service with strict self-scope.
- Lecturer portal after trusted mapping and lecturer APIs.
- Notification inbox and preferences; delivery providers remain in ULMS.
- Admin dashboards limited to approved institutional API scopes.

### Track C — Interoperability
- LTI 1.3 Core and selected Advantage services.
- Edu-API provider/consumer adapters.
- SCIM provisioning where required.
- OneRoster where target institutions require it.
- Documented API versioning, mappings, conformance fixtures and certification plan.

### Track D — Enterprise operations
- Multisite/multi-campus isolation.
- Backup, recovery, diagnostics and safe migrations.
- Performance budgets and page-cache correctness.
- Compatibility matrix for supported PHP, WordPress, hosting and themes.
- Accessibility and localization.
- Security review, dependency inventory and software bill of materials.
- Release automation, rollback and support playbooks.

### Track E — Commercial and ecosystem readiness
- Free core plugin with meaningful standalone utility.
- Optional paid support, hosting and managed services outside directory plugin's built-in functionality restrictions.
- Enterprise deployment support and integration services.
- Partner documentation and sandbox environments.
- Public roadmap, security policy, vulnerability disclosure and support SLA.
- No artificial gating or telemetry without consent.

## 7. Current implementation inventory and gaps

The current repository branch already contains:
- Standalone content types for announcements, programmes, departments and events.
- Taxonomies, structured metadata, five dynamic Gutenberg blocks and public-content shortcodes.
- OIDC institutional account linking (not full SSO).
- Connected API client and student/applicant self-scoped integration foundations.
- Authenticated notification inbox and preferences UI.
- Versioned tenant-scoped public-announcements backend API.
- WordPress public-announcements shortcode with server-side credential-provider interface, escaped output and public-only caching.

Still required before a connected institutional deployment:
- Real secret-manager-backed provider and least-privilege public-feed service identity.
- Confirmed permission catalog/identity provisioning for the public-read scope.
- Lecturer subject mapping and lecturer-scoped backend contracts.
- Complete LTI 1.3 / LTI Advantage implementation and conformance testing.
- Edu-API adapter and contract/conformance tests.
- Multisite/multi-campus isolation tests.
- Actual email/push notification delivery provider integrations.
- Security, accessibility, compatibility and load testing.
- WordPress.org review readiness and release archive verification.
- End-to-end tests against an authorized institutional IdP and a real staging deployment.

The current branch is development work and must not be described as WordPress.org approved, LTI/Edu-API conformant, production-ready or activated until those gates are evidenced.

## 8. Acceptance gates

A feature is complete only when:
1. Its backend contract, authorization scope and tenant boundary are documented.
2. Its WordPress UI has accessible loading, empty, success, error and unauthorized states.
3. Inputs are validated, outputs escaped and secrets redacted.
4. Unit, integration and negative security tests pass.
5. Compatibility and performance checks pass.
6. Documentation, privacy disclosure and migration/uninstall behavior are updated.
7. CI passes on the supported matrix.
8. Real external integration tests are performed where credentials and provider access exist.

A release is not activated merely because code is committed or CI passes. Staging deployment, real integrations, recovery checks and end-to-end university workflows must pass first.

## 9. Research references

- WordPress Plugin Developer Handbook: https://developer.wordpress.org/plugins/
- WordPress.org detailed plugin guidelines: https://developer.wordpress.org/plugins/wordpress-org/detailed-plugin-guidelines/
- WordPress.org common review issues: https://developer.wordpress.org/plugins/wordpress-org/common-issues/
- WordPress Plugin Check: https://wordpress.org/plugins/plugin-check/
- WordPress REST API handbook: https://developer.wordpress.org/rest-api/
- WordPress REST API authentication: https://developer.wordpress.org/rest-api/using-the-rest-api/authentication/
- WordPress nonce security: https://developer.wordpress.org/apis/security/nonces/
- WordPress sanitization: https://developer.wordpress.org/apis/security/sanitizing/
- WordPress Multisite handbook: https://developer.wordpress.org/advanced-administration/multisite/
- WordPress.com plugin installation plans: https://wordpress.com/support/plugins/install-a-plugin/
- 1EdTech LTI standards portal: https://standards.1edtech.org/lti/
- 1EdTech LTI Advantage implementation guide: https://standards.1edtech.org/lti/guides/implementation_guide/implementation-guide
- 1EdTech Edu-API v1.0 specification: https://standards.1edtech.org/edu-api/specifications/standards/v1p0/
- 1EdTech Security Framework: https://www.1edtech.org/standards/security-framework
- Moodle external web services: https://docs.moodle.org/dev/Web_services
- Tutor LMS: https://wordpress.org/plugins/tutor/
- LifterLMS: https://wordpress.org/plugins/lifterlms/
- Edwiser Bridge: https://wordpress.org/plugins/edwiser-bridge/
- LearnDash overview: https://docs.nexcess.com/software/learndash/introducing-learndash/

Research reviewed 26 December 2026. Competitor capabilities and WordPress.com plan availability may change; verify again before public launch.
