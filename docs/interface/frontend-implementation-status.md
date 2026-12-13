# ULMS frontend implementation status

## Design commitment

Preserve the approved clean, professional, modular, multi-card and multi-tabbed responsive web/PWA interface. This implementation extends the approved design and does not replace it.

## Delivered frontend foundations

- Responsive application shell with grouped navigation across personal workspace, role workspaces, academic operations, teaching and learning, people and records, university services, platform capabilities and governance.
- Dedicated Student Workspace, Faculty Workspace, Academic Administration, University Management and Platform Operations entry points.
- Distinct domain experiences for My Work, Courses & Curriculum, Enrolment, Learning Spaces, Assessment, Student Records, Staff & Faculty, Grades & Transcripts, Finance, Library, Communications, Institution Settings, Integrations, Preferences, Developer & Partner Portal, and Devices & Offline.
- Each domain workspace exposes Overview, Workflows, Module Scope and Access & Governance tabs with domain-specific workflows, record categories, intended personas, policy boundaries and module details.
- Every one of the 16 canonical workstreams and all 91 module records is represented in the workspace scope. This is catalog coverage, not implementation completion of all 91 product modules.
- Generic "coming soon" screens were removed from the mapped domain views. API-pending states remain explicit; no fake learner, grade, invoice, payment or operational records are presented.
- Searchable module catalog exposes canonical module IDs, workstreams, roadmap statuses, dependencies and acceptance criteria.
- Academic calendar APIs support tenant-scoped reading/creation, draft metadata editing and term replacement using server-issued `updatedAt` concurrency tokens, publication, published-calendar archival, archived-calendar reopening, scheduled-term activation and active-term completion. PR #130 adds immutable tenant-scoped lifecycle snapshots, migration 0009, a bounded paginated history endpoint and a responsive read-only History viewer; the viewer clears history state on sign-out and institution switch. Exact-head CI/typecheck/build/tests, CodeQL, Dependency Review and repository governance passed before merge as `4940ab2b559e43d75727b7f3d2a91e8a6d9cca53`. PR #115 delivers the draft-only metadata editor with term-boundary revalidation; all five exact-head CI/security/governance checks passed before merge. Organization APIs support validated tenant-scoped hierarchy create/read/update/archive/restore/reparent workflows; server permissions and parent/concurrency checks remain authoritative.
- Responsive layout, mobile navigation, workspace/activity tabs, navigation filtering, keyboard focus styling, reduced-motion support and PWA icon registration are included.
- Added live browser network-state detection, an explicit offline read-only shell notice, and the standards-based install prompt when the browser supports installation. These indicators do not claim the API is healthy merely because the device is online.
- MAC remains the privileged platform control-plane concept; MAD remains operational visibility. Their screens describe the required control and telemetry domains without presenting unimplemented actions or fabricated live metrics.

## Authentication and tenant-session implementation — PR #89

- Implemented OIDC Authorization Code flow with PKCE S256, state validation, HTTPS discovery, public-client token exchange and access-token response validation.
- Browser access tokens are held in JavaScript memory only. PKCE state and verifier are short-lived in session storage and removed before token exchange. No access token or client secret is stored in local storage or session storage.
- Protected API calls attach an Authorization Bearer token and omit ambient cookies.
- Added authenticated `GET /auth/session`, returning the authenticated subject ID and tenant IDs resolved from active server-side memberships.
- The frontend automatically selects a sole verified membership and requires explicit selection for multi-tenant identities. It sends `X-Tenant-ID` only as an untrusted selection hint.
- The authentication guard and MongoDB identity directory independently validate membership and resolve the selected tenant's roles and permissions. Client-side tenant selection is not authorization.
- Logout calls `POST /auth/logout` to revoke the current token and clears in-memory credentials and tenant-specific UI records.
- Added `apps/web/.env.example` and deployment guidance in [frontend-authentication-and-tenant-selection.md](./frontend-authentication-and-tenant-selection.md).
- PR #89 passed repository TypeScript typecheck, workspace build, complete test suite, CodeQL, dependency review and governance checks before merge. Merge commit: `124c25083d3c6158421579a907207e998c8867e5`.

## Backend and deployment dependencies still outstanding

- Production identity-provider registration, issuer, public client ID, exact redirect URI, CORS allowlist and API audience/JWKS configuration must be provisioned per deployment.
- MongoDB active tenant membership and tenant registry records must be provisioned and validated for real users.
- Refresh-token rotation, silent reauthentication, identity-provider single logout, step-up MFA challenge UX, account recovery and trusted-device management are not implemented.
- Browser end-to-end authentication, multi-tenant switching, revoked-token, expiry, negative authorization and accessibility acceptance tests against a configured identity provider remain required.
- The current web client must not be described as production-ready until the deployment checklist and automated browser acceptance tests pass.

## MAD administrator-session display isolation

- The MAD overview automatically refreshes its authorized aggregate snapshot every 60 seconds while its browser tab is visible; background tabs do not poll, the previous same-session snapshot remains visible during a periodic refresh, and manual refresh/session changes retain the existing clear-before-load behavior. This is periodic polling, not a streaming telemetry feed; the API remains the source of truth.
- The MAD overview clears previously displayed aggregate metrics before requesting data for the current administrator session. A session switch or explicit refresh therefore cannot leave the prior session's aggregate snapshot visible while the next request is pending.
- Existing request-sequence guards continue to discard stale responses; authenticated requests omit ambient browser credentials and disable caching.
- This is a frontend display-isolation safeguard. Platform-admin authorization, recent MFA, tenant/platform scopes and data aggregation remain backend responsibilities.

## Domain workflow boundaries

- Calendar and organization interfaces call real documented API routes and require a valid Bearer credential, verified tenant context and corresponding backend permissions. The organization hierarchy supports inline name editing through `PATCH /academic/organizations/:organizationId`; the backend requires `academic.organization.update` and an `expectedUpdatedAt` concurrency token. Active leaf units expose a soft-archive action through `PATCH /academic/organizations/:organizationId/archive`; the UI hides the action when active children exist, asks for confirmation, and sends the current server-issued `updatedAt` token. The backend remains authoritative for `academic.organization.archive`, child checks and concurrency. The backend also supports `PATCH /academic/organizations/:organizationId/restore` under `academic.organization.restore`, requiring the current version token and an active parent for child units; the frontend exposes an archived-record view and parent-first restore controls; it refreshes active/archived hierarchy data after each mutation, while backend permission, parent-state and concurrency checks remain authoritative. The backend also exposes permission-guarded subtree reparenting with cycle/depth checks, descendant ancestry recalculation and transactional parent locking; the frontend exposes a constrained Move editor for active faculties, schools and departments, excludes self/descendant and excessive-depth targets, and submits the latest server concurrency token; backend policy and integrity checks remain authoritative.
- Other domain workspaces are structured frontend experiences and workflow specifications; their record lists and mutations remain unavailable until their real APIs, authorization policies and backend tests are implemented.
- Role-oriented navigation is not a client-side role switch. Server-side identity, tenant context, effective role and permission checks remain authoritative.
- MAC demo-data controls are not exposed as active actions until the privileged governance service exists. Demo data remains isolated synthetic non-production data; production seeding is prohibited.
- MAD metrics must come from production telemetry with freshness and provenance. No sample values are represented as live metrics.

## PWA and offline boundaries

- ULMS application icon is registered in the PWA manifest and exposed as the favicon. PR #92 configures Vite PWA/Workbox static app-shell precaching, obsolete-cache cleanup, API navigation-fallback exclusion, browser network-state awareness and the supported installation prompt.
- The UI detects `online`/`offline` events and warns that offline mode currently provides only the cached shell. Authentication, live records and mutations require connectivity; no mutations are queued or replayed.
- IndexedDB durable persistence, encrypted offline storage, durable synchronization, retry orchestration, conflict resolution, offline authorization, device registration and ULMS Device SDK are not yet complete. The current service worker must not be interpreted as offline-capable business data storage.
- Offline cache policy must enforce tenant/user isolation, data classification, expiry and revocation before any sensitive data is cached.

## PWA/network-readiness increment — merged in PR #92

- Added a network-state indicator and install prompt for browsers that emit `beforeinstallprompt`.
- Added a clear offline warning with explicit read-only cached-shell behavior.
- Configured Workbox static asset precaching and excluded API paths from navigation fallback. No authenticated API responses are runtime-cached.
- All five required exact-head checks passed; merged as `d1f6d5595cc76583ee7332f426151ee3243f917e`.

## Current implementation accounting

- Canonical catalog scope: 91 modules across 16 workstreams.
- Workspace scope coverage: 91 of 91 modules represented.
- Catalog status baseline: 11 modules in progress, 80 planned, and 0 recorded as fully built and verified.
- The 11 in-progress modules are PLT-001, PLT-005, IAM-003, IAM-004, ACA-001, ACA-003, ACA-004, ACA-005, ACA-006, LRN-005 and INT-003. LRN-005 now includes tenant-scoped assessment definition/opening, bounded active-enrollment roster discovery, separately permissioned identity projection, and transactional draft-score read/write with optimistic revisions. Remaining Gradebook acceptance includes submission, independent moderation/reopen/publish, grading-scheme lifecycle, deterministic results and immutable snapshots, controlled release/history, enrollment lifecycle coordination, replica-set failover/load acceptance and browser-level workflow parity. The catalog defines "built" and "verified" using implementation, acceptance, test, security/tenant and documentation evidence; workspace scaffolding does not change those statuses.
- The frontend foundation, OIDC/tenant-session integration, PWA cached-shell readiness and academic organization lifecycle UI (inline edit, active-leaf archive, archived-record restore and constrained subtree Move) are merged. The complete university product, most domain APIs and all durable offline/device capabilities remain in progress.

## Student released-results fail-closed behavior

- When a released-results history request fails—including a later-page request, expired authorization, tenant-context cancellation or malformed response—the workspace now clears all previously loaded snapshots, pagination cursors and duplicate-tracking state.
- This prevents previously retrieved academic records from remaining visible after the current request can no longer establish an authorized, valid result set.
- Regression coverage asserts that the failure path clears the result collection and pagination state before displaying the error.
- This is a security/integrity correction; it does not claim transcript certification or completion of the wider records-management module.

## Institutional resource registry refresh integrity

- Institutional resource registration and registry-reference archival now require a successful authoritative list refresh before the UI reports verified success.
- If the write is accepted but the follow-up list request fails or is superseded, the workspace explicitly reports accepted-but-unverified state and directs the operator to reload.
- The registry remains reference metadata only; creating or changing the owning student, staff, course, enrollment or organizational domain record remains the responsibility of its owning workflow.
- This is a frontend integrity correction, not completion of the institutional resource, identity, enrollment or student lifecycle modules.

## Academic course, offering and enrolment refresh integrity

- Programme registration, curriculum draft creation/editing and curriculum publish/retire, course catalogue creation/editing, course activation/archive, course-offering creation/editing and offering lifecycle actions now distinguish a successful write response from a successfully refreshed authoritative registry. If the follow-up registry read fails, the UI reports that the write was accepted but its resulting state could not be verified and instructs the operator to reload.
- Student enrolment and reasoned withdrawal now apply the same rule to the active offering register. A successful write followed by a failed register read is never presented as a fully verified UI success.
- Stale or superseded reads remain guarded by request sequence checks. Backend tenant membership, permissions, eligibility, lifecycle and transactional event controls remain authoritative.
- This is a frontend state-integrity improvement; it does not complete the course/offering or enrolment modules, nor does it substitute for browser E2E and replica-set acceptance.

## Verification and release gates

- Merged PR #89 validation: TypeScript typecheck, build, test suite, CodeQL, dependency review and repository governance all passed.
- Configure the production identity provider and API environment using the deployment guide before attempting live sign-in.
- Run browser E2E and accessibility tests against the configured identity provider and a test tenant.
- Verify tenant membership rejection, cross-tenant isolation, permission denial, token expiry, token revocation and logout.
- Continue to update this status file and the canonical module roadmap only when implementation and verification evidence justify a status change.

## Academic calendar policy-window frontend increment

The academic-calendar workspace now loads the active tenant's published institutional calendar policies and offers an optional policy pin when creating a draft calendar. It displays the immutable policy code/version pinned to existing calendars. Term creation and draft term editing expose paired registration and examination date windows; saved values are sent only as complete pairs, and the calendar table displays configured windows.

The UI does not create, edit, publish, retire or audit institutional policies; those operations remain backend APIs without a complete policy-management experience. The browser only offers policies returned by the authenticated tenant-scoped API. Policy effective-period, maximum-window, holiday and lifecycle enforcement remains authoritative in the backend. No frontend-only validation is treated as a security or business-rule boundary.

This increment does not complete registration/examination scheduling integrations, dependency adapters, cancellation/restore management UX, live replica-set acceptance or identity-provider E2E/accessibility acceptance. ACA-001 remains in progress.


## Academic calendar policy pinning and term-window UI — merged PR #151

- The academic-calendar workspace loads published policy versions for the active tenant and offers an optional immutable policy pin during draft calendar creation.
- Existing calendar rows display the pinned policy code/version.
- Draft term creation and editing expose paired registration and examination date windows; the calendar table displays configured windows.
- The frontend submits only complete date pairs. The backend remains authoritative for policy effective-period, maximum-duration, timezone and holiday validation.
- Policy authoring, draft editing, publication, retirement and audit-history administration remain backend APIs without a complete policy-management UI.
- Cancellation, dependency registration/release and guarded revision-restore administration are not yet exposed in the frontend.
- Actual registration/examination scheduling integrations, automatic downstream dependency adapters, live replica-set policy/audit/restore race and rollback acceptance, production audit-role enforcement and identity-provider browser E2E/accessibility acceptance remain outstanding.
- PR #151 passed all five exact-head checks and post-merge main CI, CodeQL and repository governance. ACA-001 remains in progress; module accounting remains unchanged.


## Master Admin Dashboard live readiness increment — merged PR #184

- MAD now calls the existing public `GET /health/live` and `GET /health/ready` endpoints.
- The frontend validates the readiness response shape before showing MongoDB connectivity and trusted authentication-provider readiness.
- Loading, healthy, unavailable and not-ready states, explicit refresh, abort-on-unmount behavior and last-checked time are implemented.
- This is a live API process/dependency readiness check only. It does not provide tenant onboarding, usage, latency history, infrastructure capacity, financial metrics or alert history. Those remain explicitly not connected until authoritative telemetry services and APIs exist.
- PR #184 passed ULMS CI (including typecheck, production build, PWA verification and tests), CodeQL, dependency review and repository governance before merge.

## Shared domain workspace accessibility increment — merged PR #185

- The Overview, Workflows, Module Scope and Access & Governance tab strip now supports Left/Right Arrow, Home and End navigation, wraparound, roving tab focus and focus-following selection.
- The active panel is focusable and references its tab with `aria-labelledby`; tab state remains controlled by React.
- This applies across all domain workspace views without changing their API readiness or functional status.
- PR #185 passed ULMS CI, CodeQL, dependency review and repository governance before merge.

## Frontend status after the MAD and accessibility increments

- The frontend still has an initial shared application shell, real calendar and organization workflows, Gradebook assessment foundation, domain workspace specifications and the module catalogue.
- MAD now has two live health checks; the remaining operational dashboard data is not connected.
- MAC still has no integrated platform-governance backend or production control actions. The privileged platform step-up policy is a backend security foundation only, not a complete MAC console.
- Student, faculty, finance, library, communications, records, developer, integration and offline/device workspaces remain incomplete beyond their documented shells/specifications and any separately merged domain foundations.
- These increments do not change the canonical 91-module catalogue: 11 in progress, 80 planned, 0 fully implemented and 0 verified complete. Frontend UI improvements must not be used to inflate module completion counts.


## Tenant-switch state isolation — merged PR #188

- Changing the active institution now cancels in-flight tenant-scoped GET requests, clears tenant-scoped calendar/policy/organization data and open edit/history state, and reloads the active workspace.
- Aborted reads are ignored instead of overwriting the next tenant's loading state.
- The Gradebook component remounts on tenant changes so its offering ID, assessment register and draft form state do not persist across institutions.
- Sign-out cancels outstanding tenant reads before local session state is cleared.
- Non-GET requests are not treated as cancelled by browser abort; server-side authorization and tenant transaction boundaries remain authoritative.
- This is client-side stale-state defense in depth, not a substitute for API tenant isolation.

## PWA update experience — merged PR #189

- Added accessible offline-shell-ready and update-available prompts using the Vite PWA React registration hook.
- Service-worker updates now use an explicit user-confirmed reload instead of automatic activation while the user may be working.
- The prompt can be dismissed and is responsive and keyboard accessible.
- Added the Workbox window runtime dependency required by the PWA React registration hook.
- Existing API cache exclusions remain in force. Offline shell readiness is not offline academic-record access or durable offline mutation synchronization.

## Frontend status after PR #189

- Current live functional frontend integrations remain academic calendars, academic organizations, Gradebook assessment definition/opening, and MAD API process/dependency health.
- Shared application navigation, module catalogue, domain workspace shells, role-oriented workspaces and MAC/MAD entry points exist, but many remain specifications or foundations rather than complete workflows.
- MAC privileged governance operations are not yet integrated; the backend step-up foundation does not make the MAC console complete.
- Gradebook now integrates active-offering discovery, assessment setup/opening, trusted enrollment roster, separately permissioned student identity projection and transactional draft-score register/save. Assessment submission, independent moderation/reopen/publish, grading schemes, results calculation/snapshots, controlled staff release/history and full browser-level parity remain outstanding; the student released-results self-service view/export/print is a separate existing slice.
- Course/curriculum, enrolment, learning delivery, student/faculty lifecycle, transcripts, finance, library, communications, records, developer/integration and offline/device workspaces remain incomplete.
- Current canonical module accounting remains 91 total: 11 in progress, 80 planned, 0 fully implemented, 0 verified complete. Historical references to 7 in progress / 84 planned describe the earlier baseline and are superseded by the current catalogue.


## Student released-results workspace — frontend slice in PR

- Added a dedicated Student Workspace screen for the signed-in learner's own formally released result snapshots.
- Uses the shared API client and active tenant context; no manual tenant or student-resource identifier is accepted by the screen.
- Validates release evidence, snapshot/source hashes, result bounds and response shape before display; supports cursor pagination and explicit loading/empty/unauthorized/unavailable states.
- The component clears with tenant changes through a tenant-keyed remount.
- **Backend integration is still pending:** the current target Gradebook controller does not yet expose `GET /academic/gradebook/me/released-result-history`. The screen reports service unavailability and does not fabricate records until that route is implemented and tested.
- This is a frontend slice, not completion of the Student Portal, result release, transcript or Gradebook modules.


## Role workspace navigation — rebased frontend increment

- Added responsive destination cards to the Overview tab of Student, Faculty, Academic Administration, University Management and Platform Operations workspaces.
- Cards navigate through the application's central view state to existing domain workspaces; they do not fake API operations or claim backend connectivity.
- Faculty shortcuts cover learning, assessment, Gradebook, student support and records.
- Academic administration shortcuts cover calendars, organizations, courses/curriculum, enrolment, student records and academic records.
- University management shortcuts cover academic operations, people, records, finance, library and communications.
- Platform operations shortcuts cover tenant administration, integrations, developer and devices/offline. MAC/MAD remain distinct governance destinations.
- Student services shortcuts expose learning, assessment, academic records, finance, library and communications alongside the separately validated released-results screen.
- Responsive layout, semantic button controls and visible keyboard focus are included.
- This is a navigation improvement only; destination APIs and domain workflows remain incomplete where previously documented.


## Tenant demo-fixture consumer parity — Phase 123

- Restored the recovered original's tenant-facing, read-only synthetic fixture consumer as a dedicated shareable workspace, separate from MAC's privileged dataset-governance console.
- Uses the active tenant selection as a hint only; the API must independently verify bearer identity, membership, dataset availability and tenant policy. Requests omit ambient credentials and disable caching.
- Fixture manifests are schema-validated before display and must be TEST/SANDBOX data with every record explicitly marked `demoOnly: true`.
- The current development repository does not yet contain the tenant demo-fixture API route. The UI explicitly reports that dependency as unavailable; no backend integration or module completion is claimed.
- Added Node contract tests for dataset identity, fixture-only records, environment, record presence and attribute types. Phase 123 does not change the 91-module status baseline.


## Accessible workspace navigation increment — Phase 124

- Extracted workspace filtering into a dependency-free, unit-tested navigation helper. Search is case-insensitive, trims surrounding whitespace, and matches workspace group titles, labels and stable route identifiers.
- Empty search results are announced accessibly rather than leaving a blank navigation region; Escape clears a non-empty query.
- Navigation exposes the current workspace with `aria-current="page"`, uses explicit button types and provides a stable navigation region target for the search control.
- The change improves discovery and keyboard/screen-reader context without changing the approved information architecture or implying that a listed workspace is API-backed.


## Mobile navigation accessibility increment — Phase 125

- The compact-screen navigation toggle now exposes its expanded state and controls the named sidebar region.
- Opening the mobile navigation presents a dismissible backdrop; selecting a workspace, using browser navigation, or tapping the backdrop closes the drawer.
- Escape closes the drawer, and focus returns to the navigation toggle after dismissal.
- The overlay is restricted to the mobile breakpoint and does not change desktop navigation or workspace information architecture.


## Recovered Gradebook workflow parity audit — Phase 126

- Compared the recovered original Gradebook screen with the current development implementation and recorded the complete recovered workflow scope in `docs/frontend/recovered-gradebook-parity-phase-126.md`.
- The original frontend contains roster and student identity projection, score entry, independent moderation, grading-scheme lifecycle, weighted results, immutable snapshots, release/supersede/revoke decisions, release audit history and student academic/released-result history.
- The current development API exposes only assessment list/create/open. The additional recovered UI routes are not implemented by the current API and are not enabled in the current frontend.
- This audit preserves the original product scope without treating route strings or old UI tests as proof of backend implementation. Gradebook remains in progress and module counts are unchanged.


## Phase 127 — student released-results export

- Added a client-side CSV export to the authenticated student released-results workspace. The export includes only snapshots already returned by the existing signed-in student self-service endpoint; it does not request additional records or expose staff-only data.
- Export columns retain course-offering reference, release timestamp/version, grading scheme, assessment count, weighted result, grade, grade point, snapshot ID, release-event ID and source SHA-256.
- CSV cells are quoted and escaped; spreadsheet formula prefixes are neutralized to reduce CSV formula-injection risk. The export is UTF-8 with BOM for spreadsheet compatibility.
- The export action is unavailable until at least one validated released snapshot is loaded. It exports the currently loaded pages only; users can load additional history pages before exporting.
- Added dependency-free Node tests for CSV structure, quoting, evidence preservation, formula-prefix neutralization, invalid inputs and deterministic filenames.
- This is a frontend-only enhancement. It does not imply transcript issuance, downloadable official transcript documents, or staff-side result-release workflows.


## Phase 128 — printable student released-results view

- Added a print action beside the CSV export for authenticated student released-result snapshots already loaded and validated by the existing self-service workflow.
- Print output includes the loaded result snapshots and release verification references, while excluding application navigation and interactive controls.
- The printed heading explicitly identifies the output as a personal copy and states that it is not an official transcript or certified academic statement.
- Added print-specific layout rules for readable tables, page margins and snapshot page-break protection. The CSV export remains available and unchanged.
- This is a browser print view only; it does not create, sign, certify or issue institutional transcripts.

## Faculty workspace discovery increment — Phase 129

- Added responsive search across faculty destination labels, descriptions, stable route identifiers and group descriptions.
- Added a capability filter that distinguishes currently API-backed entry points from workspace destinations whose domain APIs remain pending.
- Search and capability filters compose, hide empty groups, expose a live destination count and provide an explicit clear-filters state when no destinations match.
- Extracted filtering into the dependency-free `faculty-workspace.mjs` contract and added tests for case-insensitive search, route/description matching, capability filtering, empty results and source immutability.
- This improves navigation and discovery only. It does not grant permissions, create role switching, or claim that pending destination APIs are operational.

## Role workspace discovery increment — Phase 130

- Added responsive search and capability filters to Student, Academic Administration, University Management and Platform Operations role workspaces.
- Search covers destination labels, descriptions, route identifiers and group descriptions; empty groups are hidden and unmatched searches provide a clear-filters recovery action.
- Capability filtering keeps API-backed entry points, console UI with pending platform APIs, and workspace foundations with pending domain APIs as separate states.
- Added a live destination count and dependency-free unit tests for search, capability distinctions, empty results and immutable source catalogues.
- This is navigation/discovery only. It does not implement pending domain APIs, authorize role changes, or turn MAC/MAD console foundations into operational governance services.

## Domain module catalogue filters — Phase 131

- Added an implementation-status filter to each generic domain workspace module catalogue, distinguishing `In progress` from `Planned` entries.
- Expanded search to module identifiers, names, workstreams, acceptance criteria and dependency identifiers.
- Combined search/status filters preserve catalogue order; live result counts, responsive controls and a clear-filters recovery action are included.
- Added a dependency-free filter contract and automated tests for blank queries, matching fields, status filtering, composed filters, empty results and source immutability.
- This only improves catalogue navigation. It does not change module delivery status or represent planned modules as implemented.

## MAD aggregate response contract — Phase 132

- Extracted the Master Admin Dashboard response validator into a dependency-free contract with dedicated automated tests.
- Rejects malformed readiness timestamps, missing/non-integer/negative/unsafe counts and inconsistent demo-dataset totals across enabled/disabled, hidden/visible and TEST/SANDBOX dimensions.
- The dashboard only renders aggregates that pass the contract; no records or operational values are fabricated.
- This is frontend response validation, not a new MAD API or expanded operational telemetry.


## Gradebook assessment register discovery — Phase 133

- Added case-insensitive assessment search across stable IDs, names and descriptions.
- Added exact lifecycle filters for draft, open, submitted, approved, rejected and published assessments.
- Search and status filters compose; the register reports visible versus total assessments and offers a clear-filters empty state.
- Weight allocation, completeness checks and opening eligibility continue to use the complete loaded register, never only the filtered subset.
- Added dependency-free contract tests for search, lifecycle filtering, combined filters, unknown status fallback, no-match results and source immutability.
- This remains limited to assessment listing and existing API-backed create/open operations; no roster, scoring, moderation, grading scheme or institutional release APIs are implied.

## Student released-results history discovery — Phase 134

- Added local search across loaded course-offering IDs, snapshot IDs, grading-scheme names and published grades.
- Added newest-first and oldest-first release ordering with stable ordering for equal timestamps.
- CSV export and print now operate on currently visible filtered snapshots, and controls are disabled when no records match.
- The interface states that discovery/export applies only to pages already loaded; pagination remains the mechanism for retrieving additional server-authorized history.
- Added dependency-free tests for searchable fields, case-insensitive matching, combined filtering/sorting, fallback behavior, empty results and source immutability.
- No additional API, student identity field, transcript issuance or new academic record capability is implied.

## Platform-console session-race protection — Phase 135

- Added monotonically increasing request generations to MAD overview refresh and MAC demo-data inventory refresh.
- Responses, errors and loading-state completion from an older request are ignored after a newer refresh, access-token change or component unmount.
- Missing-session transitions clear the relevant protected view and stop the loading indicator.
- This prevents late responses from a prior administrator session from repopulating a protected console after the session has changed.
- No backend authorization behavior is replaced; server-side privileged grants, MFA, tenant/platform scope and audit remain authoritative.

## MAC demo-data response validation — Phase 136

- Added runtime validation for demo-data inventory metadata, standard synthetic fixture templates and approval references before the console accepts API responses.
- Inventory requires unique UUID dataset IDs, bounded names, TEST/SANDBOX environment values, boolean lifecycle flags and safe non-negative record counts.
- Fixture templates require TEST/SANDBOX, unique fixture IDs, supported entity types, explicit `demoOnly: true`, bounded display metadata and scalar-only bounded attributes.
- Approval references must be UUIDs. Invalid payloads fail closed and are not rendered or used in subsequent actions.
- Added dependency-free contract tests for valid data, malformed/duplicate/production records, unsafe attributes and invalid approval references.
- These are client-side validation controls; the privileged backend must independently enforce the same or stricter policy and immutable audit.

## MAC authorization-policy input validation — Phase 137

- Extracted policy draft normalization and validation into a dependency-free contract.
- Requires non-empty bounded tenant, policy, action and resource identifiers; explicit ALLOW/DENY effect; ACTIVE/DISABLED status; UTC ISO timestamps and a strictly later expiry.
- Approval IDs and approval responses must be valid UUIDs before the UI enables decision or apply actions or accepts a returned approval reference.
- Added tests for normalization, empty/oversized identifiers, invalid enumerations, timestamp format/order and approval references.
- The API remains authoritative for tenant existence, policy semantics, privileged grants, MFA, separation of duties, approval binding and audit.

## MAC platform-audit console hardening — Phase 138

- Added a strict runtime contract for audit event pages: maximum 50 records, unique bounded event IDs, UTC timestamps, bounded action/outcome and optional metadata, and a bounded opaque pagination cursor.
- The console rejects malformed event pages before rendering, deduplicates events when pagination overlaps, and ignores stale responses after a newer query or OIDC session change/unmount.
- A missing administrator session clears previously loaded events; stale requests cannot restore them.
- Added dependency-free tests for valid/empty pages, malformed records, invalid outcomes/timestamps, duplicate IDs, oversized fields and cursor shape.
- Server-side audit integrity verification, audit-read authorization, MFA and immutable event storage remain authoritative.

## MAD aggregate timestamp contract — Phase 139

- Tightened the MAD overview response validator to accept only explicit UTC ISO-8601 timestamps with valid calendar/time values.
- Rejects date-only strings, local timestamps, timezone offsets, impossible dates and out-of-range clock values before rendering the generated-at indicator.
- Added regression tests for accepted UTC precision forms and malformed/ambiguous timestamps.
- Existing aggregate count safety and demo-data dimension reconciliation remain enforced. The server remains authoritative for metric provenance and audit integrity.

## MAC demo-data session-transition protection — Phase 140

- Clear the demo-data inventory, pending fixture template, approval task, notices and errors when the administrator OIDC access token changes.
- Guard all approval-request, fixture-template, approval-decision and approved-execution response handlers against the session that initiated them.
- Stale responses from a prior administrator session cannot repopulate the new session's UI or overwrite its busy/error state.
- Added a dependency-free session identity contract and tests.
- This is UI response isolation only; API authorization, approval separation-of-duties, revocation and operation atomicity remain server-enforced. An already accepted server request may complete independently of a client session switch.


## Gradebook draft score entry — Phase 141 (merged PR #286)

- Connected the Gradebook Roster tab to the tenant-scoped assessment-entry read API and revision-protected draft-score write API.
- Added open-assessment selection, bounded score input, per-enrollment save feedback, response-shape validation, and stale-request/session transition protection.
- The API enforces the open-assessment lifecycle, active enrollment under the selected offering, finite score bounds, separate score-read/write permissions, optimistic revisions and a shared assessment serialization guard.
- Score persistence and actor-attributed transactional outbox events commit together; the UI describes these as draft scores only and does not imply submission, grading, moderation or publication.
- PR #286 also adds actual three-member MongoDB replica-set HTTP concurrency coverage and updates the Gradebook parity/91-module coverage documentation. All five exact-head CI, CodeQL, TypeScript, dependency-review and governance checks passed before squash merge as `1c3fc04406f54e5aab14d9c396bf1d1dc43384a6`.
- Remaining Gradebook frontend/backend parity includes assessment submission, independent moderation/reopen/publish, grading-scheme lifecycle, results calculation and immutable snapshots, controlled release/supersede/revoke and release history, plus adapted browser/component acceptance for the recovered workflows. Enrollment lifecycle coordination and production replica-set failover/load acceptance also remain open.
- This increment does not change module completion accounting: LRN-005 remains in progress until its complete acceptance criteria are implemented and verified.


## Academic calendar scheduled-term cancellation — Phase 142

- Added a reasoned Cancel term action for scheduled terms in published calendars, with a 10–500 character reason and explicit calendar/term context.
- The frontend submits the current server-issued `updatedAt` token and does not send tenant identity. It clears the pending cancellation form when the active institution changes.
- The API remains authoritative for `academic.calendar.term.cancel`, published/scheduled lifecycle eligibility, optimistic concurrency, active downstream dependency checks, immutable revision history and transactional outbox publication.
- Added dependency-free frontend contract tests for action eligibility, request endpoint/payload, reason bounds, dependency-conflict messaging and tenant-switch clearing.
- This slice does not implement downstream timetable/course/enrolment/attendance/assessment/finance integrations and does not complete ACA-001.

## Academic calendar historical revision restore — Phase 143

- Added a guarded Restore this draft snapshot action in immutable version history. It is offered only for a draft current calendar whose terms remain scheduled and a same-calendar historical draft snapshot whose terms remain scheduled.
- Added required 10–500 character restore reason and explicit confirmation before replacing current draft metadata/terms.
- Submits source revision ID, current server-issued `updatedAt` token and reason to the existing revision restore API; no tenant ID is supplied by the UI.
- On success reloads the calendar register and immutable revision history. Conflicts/authorization/dependency failures do not mutate local state optimistically.
- Pending restore state is cleared on tenant switch and history close. Added dependency-free contract tests and Phase 143 documentation.
- The API remains authoritative for permission, tenant context, revision ownership, draft lifecycle, active dependency checks, policy validation, immutable history and transactional outbox. Downstream calendar consumers remain separate unfinished integrations.


## Gradebook guarded assessment submission — Phase 144

- Connected the existing Gradebook moderation workspace to a real assessment submission API. Open assessments expose a confirmed Submit for moderation action; submitted assessments are shown as awaiting independent moderation.
- Submission is rejected unless the tenant-scoped offering has 1–200 active enrollments and every active enrollment has exactly one valid saved draft score.
- The API performs the open → submitted transition and transactional outbox append together, using the assessment document as the serialization guard against concurrent score writes. Further draft score writes are rejected after submission.
- Added service tests for complete/incomplete/empty/oversized rosters, permission separation, outbox rollback and score locking; replica-set HTTP coverage for submission and post-submit rejection; and frontend contract tests.
- This is a functional submission slice only. Independent moderation, rejected-work reopening, grading schemes, results calculation, immutable snapshots, controlled release/revocation and student result history remain unfinished.


## Gradebook independent moderation and returned-work lifecycle — Phase 145

- Connected the Moderation tab to the tenant-scoped API. Authorized independent reviewers can approve or return submitted assessments; the submitter is explicitly prohibited from reviewing their own submission.
- Return decisions require a 10–2000 character reason. All decisions use the server-issued assessment updatedAt token and are recorded as append-only tenant-scoped history plus transactional outbox events.
- Added immutable moderation history viewing and controlled returned-work reopening. Only the original submitter with a separate permission may reopen rejected work, with a 10–2000 character reason; the assessment returns to open for score correction and a new submission cycle.
- Added strict MongoDB history migration 0023, service tests, migration tests, replica-set HTTP coverage for return → reopen → score correction → resubmit → independent approval, and frontend contract/workspace tests.
- Gradebook grading schemes, deterministic results calculation, immutable result snapshots, controlled publication/revocation and student result history remain unfinished. LRN-005 remains in progress; this increment does not change module completion accounting.


## Gradebook weighted results — Phase 148

- The Gradebook Results tab is connected to the weighted course-results API. Approved assessments have a separate publication action; only published assessments contribute to calculation.
- Calculation requires complete active-enrollment score coverage and exactly 100% published assessment weights, returns privacy-minimized enrollment identifiers and percentages, and emits a transactional outbox event.
- This is not official result publication. Course-offering-bound grading schemes, immutable result snapshots, release/supersession/revocation and student result history remain pending. The 91-module completion count is unchanged.


## Gradebook course-offering grading scheme registry — Phase 150

- Recovered source parity verified the original Phase 50–52 contract: immutable course-offering-bound scheme versions, strict grade-band validation, authorized creation/read, and atomic activate/retire lifecycle.
- Current ULMS API now exposes read/create/activate/retire routes under separate permissions. MongoDB migration 0024 creates a strict tenant-scoped collection, a unique tenant/offering/version index and a partial unique index enforcing at most one active version per offering.
- Version allocation and lifecycle changes run through the current tenant-scoped collection boundary and MongoDB transaction; successful operations append transactional outbox events.
- Gradebook Grading tab now loads and validates versions, creates immutable drafts, and exposes guarded activation/retirement actions. Offering changes clear stale scheme data.
- No default scheme is seeded. The current weighted-results preview is not yet mapped to grade bands; effective academic-period policy, immutable result snapshots, institutional release/supersession/revocation and student result history remain pending.
- Replica-set HTTP coverage exercises invalid bands, create/list, tenant isolation, activation, atomic replacement of the active version and retirement. Contract and migration tests cover malformed API payloads and strict index/validator expectations.
- This is a functional Gradebook workflow increment only. It does not mark the 91-module catalogue complete or change any module status.


## Gradebook active scheme result mapping — Phase 151

- Weighted course results now resolve the single active grading-scheme version for the verified tenant and course offering.
- The API validates the stored band definition and maps each rounded percentage to the highest minimum threshold not exceeding that result.
- The response includes exact scheme ID/version/name and mapped grade/grade-point. When no scheme is active, it returns percentages only and a null scheme reference; it never invents a default scale.
- Gradebook Results UI validates mapping provenance and conditionally renders grade/grade-point columns. No student identity is added to the result projection.
- Replica-set HTTP coverage verifies a third immutable scheme version, activation and the expected 94% → A / 4.00 mapping. Contract tests reject incorrect grades, points, malformed bands and fabricated mappings without an active scheme.
- Immutable snapshots, effective academic-period applicability, official release/supersession/revocation, student history and transcripts remain pending. The 91-module catalogue and module status counts remain unchanged.


## Gradebook immutable result snapshots — Phase 152

- Added strict MongoDB migration 0025 and tenant-scoped collection for append-only course result snapshots, with unique snapshot IDs and chronological history indexes.
- Snapshot creation freezes the exact assessment set, mapped result rows, grading-scheme version/bands or null, creator and timestamp. SHA-256 is calculated over canonical source fields; insertion and outbox event are transactional.
- Snapshot history uses bounded 50-item cursor pagination, validates cursor anchors and verifies every source hash before returning records. Integrity failures fail closed with service unavailable.
- Gradebook Results UI now creates snapshots, loads and pages verified history, displays provenance/source hash and captured enrollment result rows, and clears stale state on offering changes. No edit/delete controls or inferred student identity.
- Replica-set HTTP acceptance covers snapshot creation, two-item history, cross-tenant isolation, no tenant ID disclosure and tamper detection. Migration and frontend contract tests cover strict schema, hashes, cursor shape and UI state.
- Institutional release/supersession/revocation, student-facing result history and transcript issuance remain outstanding. The 91-module catalogue and module completion counts are unchanged.


## Institutional student result release lifecycle — Phase 154 (merged and CI-verified)

- Implemented API service/controller paths for idempotent RELEASE, SUPERSEDE and REVOKE events, current-state reads, linked history reads and explicit student account identity-link creation/revocation.
- Release validates the immutable snapshot, blocks creator self-approval, rechecks the active roster, verifies active student records and requires one unique active identity link plus active student membership for each enrollment.
- Release event, optimistic current-state projection and transactional outbox entry are written in one MongoDB transaction. Event integrity hashes cover canonical fields and predecessor links; student history fails closed on invalid evidence.
- Student self-service resolves the student through a verified active tenant membership and exactly one active identity link, and returns only that student's rows from currently released snapshots.
- Gradebook UI now loads the effective release state and append-only history, exposes idempotent reasoned release/supersede/revoke actions and paginates history. The existing Student Workspace self-service remains separate.
- Migration 0026 defines strict event, state and identity-link validators with unique tenant/idempotency/active-link indexes.
- PR #312 merged after exact-head typecheck, production build, tests including replica-set HTTP integration, CodeQL, Dependency Review and repository governance passed. Student identity-link administration UI was delivered in PR #315. Transcript issuance, appeals/resits, GPA/CGPA and broader student lifecycle remain outstanding; the 91-module catalogue remains 9 in progress and 82 planned.
## Course catalogue and offering lifecycle — Phase 155 candidate

- Replaces the Courses & Curriculum generic route with a dedicated live workspace for academic courses and course offerings.
- Adds course draft creation/editing, activation and reasoned archival; offering creation, draft editing, activation, closure, completion and reasoned cancellation.
- Adds strict tenant-scoped academic course migration 0027 and transactional term-dependency registration/release.
- Closing an offering advances the shared Gradebook guard revision and releases the active term dependency in the same transaction, allowing governed term completion before offering completion.
- Reuses the existing AcademicOrganizationModule for organization lookup and registers only the new course/offering controllers in AcademicModule.
- Exact-head typecheck, production build, frontend tests, migration tests and replica-set HTTP acceptance are pending. Programme curriculum version management was delivered in PR #316; prerequisites, staff assignment, capacity, timetable, enrolment, finance and broader 91-module coverage remain incomplete.


## Registrar student account identity-link administration — Phase 156 candidate

- Added a tenant-scoped, bounded and audited course-offering account-link status API with dedicated read permission.
- Added Gradebook Roster controls to link an exact identity-provider subject to an active student record and revoke existing/invalid links with a reason.
- API validates active student membership in the same tenant and one-to-one active link uniqueness. The frontend validates the response, clears stale state on offering/roster refresh and never trusts client-side link status.
- Added strict response/mutation contracts, frontend workspace tests, and replica-set HTTP coverage for active/unlinked/invalid states, revocation/relinking, permission denial and tenant isolation.
- Enrollment-to-student record association where studentResourceId is absent, admissions, broader enrollment provisioning, transcripts, appeals/resits and GPA/CGPA remain outstanding. Exact-head CI, CodeQL, dependency review and governance checks are pending before merge.


## Programme and curriculum workspace — Phase 157 merged (PR #316)

- The Academic Structure navigation route now opens a dedicated Programme & Curriculum interface with programme registration, active faculty/course discovery, curriculum version history, course requirement composition, effective dates, draft editing, publish and retire controls.
- Added tenant-scoped curriculum API routes, strict input validation, optimistic concurrency, transactional outbox events, immutable published/retired versions and a unique one-published-version-per-programme index in migration 0028.
- Course catalogue archival now checks draft and published curriculum dependencies to prevent breaking an active programme structure.
- PR #316 merged as `af1cae027b72ac4bf51352c0c0f07ba63aa08313` after exact-head TypeScript, production build, frontend/backend tests, replica-set HTTP integration, CodeQL, Dependency Review and repository governance passed.
- This is a bounded academic-structure slice, not completion of programme admissions, prerequisites, degree audits, progression, accreditation, enrolment, timetable, attendance or the 91-module frontend.


## Student enrolment registration and withdrawal — Phase 158 merged (PR #317)

- The Enrolment navigation destination now opens a dedicated registrar workspace for active students and active course offerings, active enrolment register, registration and reasoned withdrawal.
- Course-offering activation now ensures an active institutional resource record exists for its offering identifier. Enrolment creation verifies the actual active offering and active student resource, requires an explicit student link, rejects duplicate active enrolments and is protected by a tenant/offering/student unique partial index (migration 0029).
- Withdrawal uses optimistic concurrency and a mandatory reason. The archived state and actor/reason provenance are written in the transactional outbox.
- Added frontend response-contract tests, service tests and replica-set HTTP coverage for offering activation/resource registration, duplicate enrolment rejection, tenant-scoped listing and withdrawal/re-enrolment.
- PR #317 merged as `15d038fa219eda5a3ea713356819a4b2dca72c3b` on 12 December after exact-head typecheck, production build, all frontend/backend tests including the three-member MongoDB replica-set integration, CodeQL, Dependency Review and repository governance passed.
- Registration capacity, waitlists, prerequisites, cohort/programme rules, tuition holds, timetable collision checks, admissions intake/decisions and student self-service course selection remain incomplete. ACA-006 remains In progress, not complete.

## Admissions intake and applicant decision lifecycle — Phase 159 candidate

- Replaced the Admissions & Applicants generic workspace destination with a dedicated React workspace for intake creation, application windows, eligibility criteria, applicant submissions, authenticated self-history, reviewer queue and reasoned acceptance/rejection.
- Added NestJS/Fastify API routes for tenant-scoped intake create/list/open/close, authenticated application submission, reviewer list/review/decision and applicant self-history/withdrawal.
- Added migration 0030 with strict validators, tenant-scoped unique intake codes and applicant/intake uniqueness, plus reviewer-queue and self-history indexes.
- Eligibility is evaluated server-side against the intake's configured minimum qualification score and accepted qualification codes. Ineligible applications cannot be accepted.
- Applicant identity is derived from trusted tenant context; applicant self-history is subject-bound; reviewer permissions are separate; self-review/self-decision are blocked. State changes and actor/reason provenance are written through the transactional outbox.
- Added frontend response contracts, workspace tests, service tests, migration tests and a MongoDB replica-set HTTP test covering tenant isolation and lifecycle.
- Open-source research reviewed Open edX MFE architecture (AGPL-3.0; reference only), Refine, TanStack Query and Radix Primitives (MIT candidates for selective reuse). No third-party admissions source code was copied.
- Exact-head typecheck, build, frontend/backend tests, replica-set HTTP integration, CodeQL, dependency review and repository governance are pending. Applicant document verification, configurable complex eligibility, interviews/committee scoring, appeals, offer acceptance, admission-to-student provisioning, capacity/waitlists and fee/timetable checks remain incomplete; ACA-006 remains In Progress.

## Authenticated student self-service course registration — Phase 160 merged (PR #319)

- Student Portal now includes an embedded Course Registration workspace alongside released-results history.
- Added authenticated API routes for self-history and registration. The service derives the student record from the trusted tenant subject, active student membership and exactly one active student identity link; client-supplied student IDs are rejected.
- Registration checks active student state, active programme assignment, exactly one effective published curriculum, course membership in that curriculum, active course-offering state and the active offering resource registry record; it rejects duplicate active enrolments and writes the registration/outbox event in one MongoDB transaction.
- Parent offering and student resource records are version-touched within the same transaction. Self-read and self-register are separately permissioned and ABAC-checked against the resolved student resource.
- The student history response omits studentResourceId, tenantId and creator internals. Read events and registration changes are audited through the transactional outbox.
- Added frontend contract/workspace tests, service tests and a MongoDB replica-set HTTP test for tenant isolation, trusted identity, permissions, forged identifier rejection and duplicate protection.
- PR #319 merged as `5ebf8a7efc705e2e8fb9a96fefc6449a0dda57eb` on 12 December 2026 after exact-head TypeScript, production build, 218 frontend tests, 406 API tests, MongoDB replica-set HTTP integration, CodeQL, Dependency Review and repository governance passed. Registration windows, prerequisite validation, capacity/waitlists, fee holds, timetable checks, progression and student-initiated withdrawal remain incomplete; ACA-006 remains In Progress.

## Student self-service enrolment withdrawal — Phase 161 candidate

- Student Portal adds a reasoned withdrawal form for the authenticated student's active enrolment.
- The API resolves the student via active tenant membership and one active identity link, then scopes the active enrollment query by the resolved student resource ID.
- Withdrawal requires a canonical expectedUpdatedAt and 5–500 character reason; state transition and outbox event commit transactionally.
- Archived history is retained and visible to the same student; a later re-registration is permitted by the active-enrollment partial unique index.
- Added service tests, workspace tests and a MongoDB replica-set HTTP test covering self-ownership, optimistic concurrency, reason validation, archived history and re-registration.
- Exact-head typecheck, production build, tests, replica-set HTTP integration, CodeQL, Dependency Review and repository governance are pending. Institutional withdrawal approval/deadlines, refund calculation, fee holds, waitlist promotion, prerequisite reevaluation and timetable remediation remain incomplete; ACA-006 remains In Progress.


## Applicant-facing admissions decision details — Phase 163 candidate (PR #336)

- Extended the authenticated applicant's own application list to display the recorded acceptance/rejection reason, decision timestamp and withdrawal reason returned by the existing subject-scoped self-history API. Applicants must now enter a 5–500 character reason before withdrawing, using the existing optimistic-concurrency-protected endpoint.
- Added frontend regression tests covering the applicant-facing decision/withdrawal details and strict response validation: accepted/rejected records must include a valid decision timestamp and 5–500 character reason; withdrawn records must include a valid withdrawal reason.
- No new endpoint, permission, client-supplied identity, or local-only transaction was introduced. Reviewer-only queue data remains separate.
- This improves applicant visibility after a decision; offer acceptance, document verification, admissions-to-student provisioning, programme assignment and enrolment hand-off remain outstanding.
- PR #336 is open. Exact-head frontend tests, typecheck/build, CodeQL, dependency review and governance must pass before merge.


## MAC approval rejection during inventory outage — Phase 190 candidate

- Independent approval queue decisions are served by a separate approval API and do not require the dataset inventory endpoint to be available.
- The MAC demo-data console no longer disables rejection when inventory loading fails or is denied. Rejection remains gated by the shared in-flight action state and server-side approval permission, recent MFA, independent-approver and single-use checks.
- Added a regression test proving rejection is not coupled to inventory readiness.
- This is a frontend availability correction only. It does not execute dataset lifecycle operations or change the 91-module catalogue status.
