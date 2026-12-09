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
- API calls use same-origin /api by default, configurable through VITE_API_BASE_URL, include cookies and display explicit authorization, unavailable and empty states.
- Added separate MAC control and MAD operational-visibility surfaces. Unimplemented capabilities are explicitly marked unconnected.
- Added honest PWA/offline and developer API reference surfaces.
- PR #80 adds a searchable, filterable browser for all 91 atomic module records across 16 product-domain groupings, with source status, dependencies and acceptance criteria. The module data is derived directly from `docs/modules/catalog.md` and does not change module counts.

## Boundaries
- Sign-in, session issuance, MFA, tenant selection and role switching are not simulated. The backend does not yet expose a complete interactive authentication lifecycle.
- Calendar and organization create/read/publish controls call the actual documented API routes and require a valid authenticated tenant context and corresponding permissions.
- Other domain workspaces are navigation and implementation boundaries, not completed product modules. They do not display fabricated records or pretend actions succeeded.
- Vite PWA plugin configuration already exists. This increment does not claim IndexedDB durable sync, encrypted offline storage, conflict resolution, device registration or offline authorization are complete.
- MAC demo-data controls are not exposed as active actions until the privileged governance service exists. No production seeding occurs.

## Verification required
Run pnpm --filter @ulms/web typecheck and pnpm --filter @ulms/web build in CI. Review API error handling, responsive layouts and keyboard interaction before production release. Each domain still requires backend contracts, authorization rules, tests and complete user workflows.
