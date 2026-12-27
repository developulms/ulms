# ULMS WP — Research Findings and Strategic Recommendation

**Status:** Research synthesis and product direction; proposals are not yet implemented or certified.  
**Product name:** ULMS WP (working name; trademark and WordPress.org slug clearance pending).  
**Positioning:** The official WordPress gateway to the ULMS University Ecosystem.  
**Brand:** ULMS — University Learning Management System. One Connected University Ecosystem.

## Executive conclusion

ULMS WP is feasible and strategically worthwhile. It should not be positioned as another WordPress-native course/LMS plugin. The stronger opportunity is a modular integration gateway that connects existing WordPress institutional websites to the wider ULMS platform while allowing WordPress to remain the public content-management layer.

The WordPress plugin should be useful as a standalone integration shell, but ULMS remains authoritative for institutional, academic, identity and student records. The plugin must communicate with versioned ULMS APIs; it must never connect directly to MongoDB or become a second source of truth.

## Market landscape

The relevant product categories include:

- WordPress-native LMS products such as LearnDash, Tutor LMS, LifterLMS and Sensei LMS. They demonstrate established demand for course delivery, quizzes, instructor and learner workflows inside WordPress.
- Independent platforms such as Moodle, which expose integration and web-service capabilities.
- Institutional website integrations, identity providers, student information systems and learning-tool interoperability products.

This competitive landscape means a feature-for-feature WordPress course plugin would enter a crowded category. ULMS WP's differentiation should be university-wide integration: institutional identity, academic catalogue, admissions entry points, calendars, announcements, student and lecturer portal entry points, and standards-based connections to the full ULMS ecosystem.

## Interoperability strategy

Prioritize standards rather than proprietary-only interfaces:

1. **1EdTech Edu-API:** a higher-education interoperability specification for exchanging institutional, person, organization, course, offering, academic-session and enrolment data. Design compatibility into API contracts; do not claim conformance until implementation and applicable conformance testing are complete.
2. **LTI 1.3 / LTI Advantage:** secure launch and learning-tool integration, with relevant course context, roles, assignments and grade services as supported by the actual implementation.
3. **OneRoster 1.2:** optional compatibility for roster, class, course, enrolment and grade exchange, particularly where K–12 systems are part of an institution's environment. It is not the primary higher-education standard.

Reference sources:
- 1EdTech Edu-API: https://www.1edtech.org/standards/edu-api
- 1EdTech LTI: https://www.1edtech.org/standards/lti
- 1EdTech OneRoster: https://www.1edtech.org/standards/oneroster
- Moodle developer documentation: https://moodledev.io/docs/apis

## Proposed product definition

ULMS WP is an official WordPress plugin that connects WordPress websites to ULMS, providing university website features, authenticated portal entry points, public academic information and standards-based integrations with the wider university ecosystem.

### Proposed modules

- ULMS connection and connection health
- Institutional identity, branding and configuration
- Public academic catalogue: faculties, departments, programmes and courses
- Admissions information and application/enquiry hand-off
- Student and lecturer portal entry points
- Academic calendar
- Authorized institutional announcements
- Secure released-results integration
- Learning-tool integration
- Public university directory
- Notifications
- Integration health and appropriate analytics
- Developer API and extension points

These are product proposals, not assertions that these capabilities currently exist in the plugin or the ULMS backend.

## Architecture principles

- WordPress is the presentation/content and integration edge; ULMS is the system of record.
- Use versioned, documented HTTPS APIs; never connect WordPress directly to ULMS MongoDB.
- Enforce institution/tenant scope and least privilege on every backend request.
- A WordPress administrator is not automatically an ULMS institution administrator.
- Use institutional OIDC/OAuth 2.0 for user SSO where available; use short-lived, scoped tokens and server-side secret storage.
- Never expose API credentials in frontend JavaScript, HTML, logs or query strings.
- Cache only the minimum data required, with explicit TTL and invalidation strategy.
- Verify signed webhooks and prevent replay.
- Provide safe failure modes when ULMS is unavailable; do not fabricate academic data.
- Uninstallation must not delete authoritative ULMS records.
- Keep the plugin modular, theme-independent, translation-ready and accessible.

## User groups and use cases

- Prospective students and visitors: browse institution, programmes and admissions information.
- Students: authenticate and enter authorized ULMS services; access approved information such as calendars and released results.
- Lecturers: access assigned teaching and academic workflows through authorized portal entry points.
- University administrators: manage public website content and permitted integration configuration.
- WordPress site administrators: configure connection and observe integration health without acquiring academic privileges by default.

## Distribution and licensing

Potential channels:
- WordPress.org for a useful GPL-compatible core, subject to directory review and policy compliance.
- ULMS official website for documentation, support and release information.
- Private/institutional distribution for controlled enterprise deployments.

Proposed core license: GPL-2.0-or-later, subject to repository licensing review. Paid hosting, support or separately licensed services may be offered without making the free core a hollow loader. Confirm plugin name, slug and trademark use before public directory submission. WordPress trademark guidance: https://wordpressfoundation.org/trademark-policy/

## Commercial model (proposal)

- Free and independently useful plugin core.
- Optional managed ULMS hosting and support.
- Institutional onboarding and integration services.
- Enterprise deployment, multisite and multi-campus capabilities.
- Premium services only where they add genuine value; do not gate basic security or data portability.

## Security, privacy and compliance

Implement capability checks, nonce protection (not as a substitute for authorization), input validation, sanitization, output escaping, secure token handling, rate limits, tenant isolation, signed webhooks, auditability, data minimization, privacy exporter/eraser hooks where relevant, dependency scanning, accessibility and localization. Privacy disclosures must match actual data flows and retention.

References:
- WordPress plugin handbook: https://developer.wordpress.org/plugins/
- Plugin security: https://developer.wordpress.org/plugins/security/
- Plugin directory guidelines: https://developer.wordpress.org/plugins/wordpress-org/detailed-plugin-guidelines/
- WordPress REST authentication: https://developer.wordpress.org/rest-api/using-the-rest-api/authentication/

## Phased roadmap

1. Product requirements, API contracts, plugin foundation, secure connection settings and health checks.
2. Core integration, institutional identity mapping, OIDC/SSO, public information blocks, cache and audit.
3. Academic catalogue, admissions hand-off, calendar and announcements.
4. Student/lecturer services, results integration, LTI, Edu-API and optional OneRoster.
5. Multisite/multi-campus, compatibility, security, accessibility, localization and global release.

## Environment constraint

The current ULMS WordPress.com Free site cannot install third-party plugins under its current plan. This does not prevent development in the GitHub repository or testing on a separate self-hosted/eligible WordPress installation. Do not upgrade or change the live portal automatically.

## Recommendation and decision

**Recommended:** Build ULMS WP as a modular, standards-aware WordPress integration gateway—not as a competing course engine. Start with a secure, independently testable plugin foundation, a documented API contract, connection configuration and health check. Add student/lecturer and academic capabilities only when the corresponding ULMS API endpoints and authorization contracts are implemented and verified.

The name ULMS WP is a working product name. WordPress.org slug availability and trademark review remain open. No certification, WordPress.org approval, production integration or live institutional data access is implied by this research.
