# ULMS frontend implementation status

## Design commitment
Preserve the approved clean, professional, modular, multi-card and multi-tabbed responsive web/PWA interface. This work extends the saved architecture and does not replace it.

## Delivered in this increment
- Replaced the overview-only shell with grouped responsive navigation across workspace, academic, learning, people, records, university services, platform and governance.
- Added tenant-context and guest/authentication state labels; no tenant, role or institutional data is fabricated.
- Added navigation filtering, workspace/activity tabs, mobile navigation, notification disclosure, focus-visible styling and reduced-motion support.
- Added API integration for GET and POST /api/academic/calendars, PATCH /api/academic/calendars/:id/terms, POST /api/academic/calendars/:id/publish, and GET and POST /api/academic/organizations.
- PR #82 adds nested academic-term editing to calendar creation (up to 16 terms, date bounds and term identifiers), plus calendar term summaries.
- PR #84 adds a draft-only term editor for existing calendars. It uses the `academic.calendar.update` permission and the tenant-scoped PATCH endpoint; the API enforces persisted calendar boundaries, unique codes, non-overlap and draft-only state. The change passed frontend typecheck/build and all API tests before merge.
- PR #82 adds recursive tenant-scoped organization hierarchy loading and valid parent selection: faculties/schools under campuses, departments under faculties/schools, and campuses at the tenant root.
- API calls use same-origin /api by default, configurable through VITE_API_BASE_URL, and display explicit authorization, unavailable and empty states. Protected API requests use a Bearer access token; browser cookies are not used as the API authentication mechanism.
- Added separate MAC control and MAD operational-visibility surfaces. Unimplemented capabilities are explicitly marked unconnected.
- Added honest PWA/offline and developer API reference surfaces.
- PR #80 adds a searchable, filterable browser for all 91 atomic module records across 16 product-domain groupings, with source status, dependencies and acceptance criteria. The module data is derived directly from `docs/modules/catalog.md` and does not change module counts.

## Boundaries
- Sign-in, session issuance, MFA, tenant selection and role switching are not simulated. The backend does not yet expose a complete interactive authentication lifecycle.
- Calendar and organization create/read/publish controls call the actual documented API routes and require a valid authenticated tenant context and corresponding permissions.
- PR #88 adds a reusable, responsive operational workspace for 14 previously generic areas: My Work, Courses & Curriculum, Enrolment, Learning Spaces, Assessment, Student Records, Staff & Faculty, Grades & Transcripts, Finance, Library, Communications, Institution Settings, Integrations and Preferences.
- Each of those workspaces now has distinct domain language, workflow sequences, record categories, intended personas, security/data boundaries and module scope sourced from the canonical 91-module catalog. The module panel exposes dependency and acceptance criteria; no roadmap status is promoted by UI scaffolding.
- The generic "coming soon" screen has been removed. Domain pages now expose Overview, Workflows, Module Scope and Access & Governance tabs with responsive layouts and honest API-pending states.
- Dedicated Student Workspace, Faculty Workspace, Academic Administration, University Management and Platform Operations entry points are now included in the role-workspace navigation. Each has distinct learner/teaching/administrative/executive/platform workflows, record categories, intended personas and security rules, and maps its scope to the canonical catalog workstreams.
- Developer & Partner Portal and Devices & Offline now use the same domain workspace system, with distinct API/SDK/extension and PWA/device/synchronization workflows. Together, the domain and role-oriented experiences map every one of the 16 canonical workstreams and all 91 catalog modules; this is scope coverage, not a claim that the 91 product modules are implemented.
- These are role-oriented interface entry points, not a client-side role switch: the server remains authoritative for authenticated identity, tenant context, effective role and permissions.
- These are implemented frontend experiences and interaction scaffolds, not completed end-to-end domain products: record lists and workflow transactions remain unavailable until their real APIs, authorization policies and backend tests are implemented. No fake learner, grade, invoice, payment or operational data is shown.
- PWA manifest now registers the ULMS application icon and the web document exposes it as the favicon. Vite PWA service-worker generation remains configured. This does not claim IndexedDB durable sync, encrypted offline storage, conflict resolution, device registration or offline authorization are complete.
- MAC demo-data controls are not exposed as active actions until the privileged governance service exists. No production seeding occurs.

## Verification required
Run pnpm --filter @ulms/web typecheck and pnpm --filter @ulms/web build in CI. Review API error handling, responsive layouts and keyboard interaction before production release. Each domain still requires backend contracts, authorization rules, tests and complete user workflows.
