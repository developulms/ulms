# ULMS WP — Standalone University Modules

**Product:** ULMS University Gateway  
**Internal project codename:** ULMS WP  
**Status:** Implemented development tranche; subject to automated CI and review.

## 1. Two operating modes

ULMS WP is designed as one plugin with two complementary modes.

### Standalone WordPress mode

An ordinary WordPress installation can publish institutional website content without connecting to a ULMS API. WordPress owns these public website records only.

Initial standalone modules:

| Module | WordPress content type | Public shortcode |
|---|---|---|
| Announcements | ulms_announcement | [ulms_announcements] |
| Academic programmes | ulms_program | [ulms_programs] |
| Departments | ulms_department | [ulms_departments] |
| University events | ulms_event | [ulms_events] |

All four types are public, support the block editor/REST API, use WordPress publishing status and revisions, and are managed in the ordinary WordPress dashboard. Five dynamic Gutenberg blocks — University Identity, University Announcements, Academic Programmes, University Departments and University Events — expose the same safe, bounded public listings directly in the block editor. Their editor controls allow authors to set the visible item count and preview the server-rendered output. The University Identity block displays the institution name and optional tagline configured in plugin settings. Shared Faculty taxonomy organizes departments and programmes; Programme Level classifies programmes; Event Category organizes events. All taxonomies are hierarchical, public and REST-enabled. Shortcode list limits are clamped to 1–25. Public output is escaped and includes only published records.

Programme editors can define an award/qualification, typical duration and allowlisted study mode. Events add start/end date-time and venue fields. Saving requires a valid WordPress nonce and the user's edit_post capability. Dates are checked for valid calendar values and end dates cannot precede start dates.

### ULMS integration mode

When configured, WordPress connects to the ULMS versioned HTTPS API. ULMS remains authoritative for institutional identity, tenant membership, permissions, academic records, admissions, enrolments and results. WordPress is the public website and presentation/integration edge.

Standalone content does not silently synchronize into ULMS. Future synchronization requires explicit API contracts, ownership rules, conflict handling, consent/privacy controls and auditability.

## 2. Security and data ownership

- No direct WordPress-to-MongoDB connection.
- No ULMS API credentials are needed for standalone publishing.
- Public lists query published content only and have bounded result counts.
- All dynamic output is contextually escaped.
- Event metadata writes require nonce verification, capability checks, sanitization and strict date validation.
- WordPress administrators do not gain ULMS academic permissions through WordPress roles.
- Student, applicant, lecturer and academic records must be served by authorized ULMS APIs, not duplicated as standalone WordPress custom posts.

## 3. Installation and page setup

Activate ULMS University Gateway in WordPress. The plugin registers the standalone content menus automatically.

Create pages and insert one or more shortcodes:

- [ulms_announcements]
- [ulms_programs]
- [ulms_departments]
- [ulms_events]

Optionally set a list size, for example [ulms_events limit="5"]. The plugin clamps limits to 1–25.

## 4. Roadmap coverage

| Planned capability | Current position |
|---|---|
| Standalone announcements | Local public publishing implemented |
| Standalone academic programmes | Local public publishing implemented |
| Standalone departments | Local public publishing implemented |
| Standalone university events | Local public publishing implemented |
| ULMS-sourced announcements and audience targeting | Requires backend API contract and implementation |
| Academic catalogue from ULMS | Integration route implemented |
| Admissions applicant self-service | Initial self-submit/self-read integration implemented |
| Student self-service | Initial self-scoped integration implemented |
| Lecturer self-service | Blocked on trusted subject-to-lecturer mapping and self-scoped backend APIs |
| Results | Student released-results route is wired; real institutional verification and broader workflows remain |
| LTI / Edu-API | Not yet implemented or certified |
| Multisite / multi-campus | Not yet implemented |
| Accessibility, compatibility and release review | Ongoing; no WordPress.org release claim |

## 5. Required next tranches

1. Add automated accessibility checks and keyboard/screen-reader review for standalone and integration-facing output.
2. Add dedicated public university-information blocks and configurable display patterns.
3. Add standalone academic units/programme taxonomies, structured programme metadata and event categories.
4. Define a secure ULMS announcements API with tenant scope, publication status, audience permissions and audit events before implementing connected announcements.
5. Implement lecturer APIs only after a trusted identity-to-lecturer mapping exists.
6. Continue LTI 1.3/LTI Advantage and Edu-API work against their official conformance requirements; do not claim conformance before testing.
7. Add multisite and multi-campus configuration only after tenant boundaries, per-site settings and network-admin capabilities are specified and tested.

This document describes development scope, not a production or WordPress.org release certification.
