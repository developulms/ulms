# Recovered frontend parity — file-by-file disposition register

**Baseline:** recovered-repository comparison dated 2026-12-12.  
**Audit update:** source and active-test inventory checked on 2026-12-13.  
**Purpose:** close the 12-path frontend parity gap without reintroducing duplicate architecture or claiming unverified behavior.

“Superseded” means the active architecture has replaced the old file's responsibility. It does not mean every old interaction assertion has been behaviorally reproduced. Residual gaps are explicitly retained below.

## Disposition

| Recovered path | Active replacement / evidence | Disposition | Remaining gap |
|---|---|---|---|
| `apps/web/src/App.spec.tsx` | `App.tsx`; `workspace-coverage.test.mjs`; `module-workspace-route.test.mjs`; `workspace-navigation.test.mjs`; `app-assessment-routing.test.mjs` | **Superseded in part** | The old nine interaction cases include URL/history navigation and unknown-route fallback. Current source-level route coverage is present, but browser-level interaction parity must still be demonstrated. |
| `apps/web/src/GradebookWorkspace.test.tsx` | Active Gradebook implementation plus `gradebook-*.test.mjs` contract, assessment, moderation, schemes, snapshots, releases, identity-link, result-release and tab suites; `ui-primitives-render.test.mjs` | **Superseded in part** | The old component-level suite exercised 36 end-to-end UI interactions. Current focused tests cover domain contracts/lifecycles and source/render safeguards, but not every old UI interaction. Port the high-value API/session/tenant-switch cases into browser/component tests when the active test harness supports them. |
| `apps/web/src/MacAuthorizationPolicyConsole.test.tsx` | `mac-authorization-policy-console.test.mjs`; `mac-authorization-policy-contract.test.mjs`; `mac-session-contract.test.mjs`; `ui-primitives-render.test.mjs` | **Superseded in part** | Current checks cover verified admin session, recent MFA, independent approval, different administrator, single-use application, bearer-only requests and stale-session denial. Full interactive request/approve/apply API behavior still needs browser-level tests. |
| `apps/web/src/MacDemoDataConsole.test.tsx` | `mac-demo-data-console.test.mjs`; `mac-demo-data-contract.test.mjs`; `ui-primitives-render.test.mjs` | **Superseded in part** | Current test verifies metadata search/filter; contract suite covers payload rules. The recovered three-step UI sequence (inventory, template, independent approval, create) still needs component/API interaction coverage, including enable/disable/hide/remove governance. |
| `apps/web/src/MadOperationsOverview.test.tsx` | `mad-operations-overview.test.mjs`; `mad-overview-contract.test.mjs`; `ui-primitives-render.test.mjs` | **Superseded in part** | Current tests cover verified admin session, aggregate-only read-only API, malformed/unavailable response handling, stale request invalidation and no mutation methods. The recovered interactive refresh and tab behavior still needs browser-level verification. |
| `apps/web/src/PlannedWorkspace.tsx` | `DomainWorkspace.tsx`; `workspace-coverage.test.mjs`; planned-domain SSR assertions in `ui-primitives-render.test.mjs` | **Superseded with evidence** | The active generic workspace explicitly labels API-pending scope and avoids sample records or simulated transactions. Continue to verify every planned route's honest state as the domain APIs are added. |
| `apps/web/src/StudentReleasedResultsWorkspace.test.tsx` | `released-results-*.test.mjs`; `student-released-results-lifecycle.test.mjs`; `ui-primitives-render.test.mjs` | **Superseded in part** | Current suites cover response contracts, pagination/export/history and stale-request lifecycle. Recovered component-level tests for authenticated load, malformed response, no linked identity and tenant/account changes require full UI/API interaction parity checks. |
| `apps/web/src/TenantDemoFixtureConsumer.test.tsx` | `tenant-demo-fixture-context.test.mjs`; `tenant-demo-fixture-contract.test.mjs`; current `TenantDemoFixtureConsumer.tsx` | **Superseded in part** | Current tests verify request-context invalidation and fixture contracts. The recovered UI tests for no-session, bearer/tenant request and 403 denial must be ported to a component/API test harness. |
| `apps/web/src/WorkspaceNavigation.tsx` | `workspace-navigation.mjs`; `workspace-navigation.test.mjs`; App navigation registry and `workspace-coverage.test.mjs` | **Superseded with evidence** | One navigation registry now owns destinations; the active filter is tested for group/label/ID/description search and immutability. Browser focus, keyboard and history behavior remain in the application-level E2E gap. |
| `apps/web/src/auth/OidcSessionProvider.test.tsx` | `auth-client.ts`; `oidc-callback-validation.test.mjs`; `oidc-configuration.test.mjs`; `oidc-id-token.test.mjs` | **Superseded in part** | The active single session owner has unit coverage for state/PKCE age, one-time callback handling, issuer/redirect/scope rules, signature, issuer, audience, azp, nonce and expiry. The old React provider status/render tests are not directly ported; active app callback and logout UI need browser-level tests. |
| `apps/web/src/auth/OidcSessionProvider.tsx` | `auth-client.ts`; `oidc-id-token.mjs`; `oidc-callback-validation.mjs`; `oidc-configuration.mjs` | **Superseded with evidence** | Active app imports one centralized auth client and does not mount a competing provider. Active implementation adds bounded pending transaction age, same-origin redirect validation, issuer validation, strict response checks and memory-only access-token storage. Continue identity-provider integration and production API verification; do not restore the old provider. |
| `apps/web/src/ui/Primitives.spec.tsx` | `ui/Primitives.tsx`; `ui-primitives-render.test.mjs` | **Superseded in part** | SSR tests cover semantic headings, labels, descriptions, alerts, tables, tabs, status and empty states. The recovered interactive arrow-key/focus movement, disabled-tab and progress-clamping assertions are not all exercised by SSR and need DOM/browser tests. |

## Current test-harness finding

The active frontend package uses Node's built-in `node:test` runner and Vite SSR for primitive rendering. Its active source inventory contains focused `.test.mjs` suites for the areas above; it does not currently declare the recovered Vitest / Testing Library component-test stack in `apps/web/package.json`. Therefore the recovered `.tsx` tests must not simply be copied into the active tree: first establish a deliberate supported component-test harness, or port assertions into the existing Node/Vite SSR and contract suites without pretending SSR covers interactive behavior.

## Student Portal integration-state disclosure — 2026-12-13

The Student Portal service directory in `StudentReleasedResultsWorkspace.tsx` now labels the six linked-but-not-yet-operational student service areas explicitly: learning, student assessment submission/feedback, transcripts/progression, student finance, library services and student communications. These labels describe API integration gaps; they do not count as delivered module workflows. The released-results history and course-registration workspaces remain separate API-backed capabilities. The lifecycle test suite asserts all six disclosures so future UI changes cannot silently imply that navigation equals implementation.

## Closure protocol

1. Preserve each recovered file's unique intent; do not restore duplicate session, router or navigation owners.
2. Keep the remaining interaction gaps open until a supported browser/component harness executes them.
3. Run focused tests, the complete frontend suite, typecheck, production build and PWA verification on the exact candidate commit.
4. Update this register with commit/test references and close only the behavior actually verified.
5. Update the 91-module matrix and roadmap only when functional acceptance evidence changes; navigation and source assertions do not make a module complete.

## Non-negotiable guardrails

- React + TypeScript + Vite + Tailwind, responsive web and PWA remain the frontend foundation.
- Preserve the approved modular, multi-card, multi-tabbed ULMS design and the 91-module catalogue.
- MAC remains the privileged platform configuration/control plane; MAD remains operational visibility.
- UI visibility is not authorization. Server-side tenant scope, RBAC/ABAC, MFA, privileged access and audit remain authoritative.
- Do not use mock success, fabricated institutional records or local-only state to imply a persisted business transaction.
- Do not mark a module complete based on navigation, component presence or source-level assertions alone.


## Student assessment role-boundary guard — 2026-12-13

The Student Portal's assessment shortcut is visibly disabled while the student submission/feedback API remains pending. The generic `assessment` route currently mounts the staff-facing `GradebookWorkspace`; allowing the student shortcut to navigate there would cross role-workspace boundaries and expose a faculty-oriented interface to a student entry point. The shortcut therefore remains discoverable with its pending integration state, but it does not navigate until a dedicated student assessment workflow is implemented. A regression test asserts the disabled state and absence of the staff Gradebook navigation handler.


## Role-workspace capability inventory reconciliation — 2026-12-13

The academic-administration role catalogue previously labelled four API-backed destinations as pending. The capability metadata now identifies `academicStructure`, `admissions`, `courses` and `enrolment` as API-backed entry points, based on the active frontend route components and registered NestJS modules/controllers:

- Academic structure/curriculum: `CurriculumWorkspace` and `AcademicCurriculumController` (`services/api/src/academic/curriculum.controller.ts`), registered in `AcademicModule`.
- Admissions: `AdmissionsWorkspace` and `AdmissionsController` (`services/api/src/admissions/admissions.controller.ts`), registered in `AdmissionsModule`.
- Courses and offerings: `CourseOfferingWorkspace` and `AcademicCourseController` / `AcademicCourseOfferingController` (`services/api/src/academic/course-offering.controller.ts`), registered in `AcademicModule`.
- Staff-managed and student self-service enrolment: `EnrollmentWorkspace`, `StudentCourseRegistrationWorkspace`, and `StudentEnrollmentController` (`services/api/src/academic/student-enrollment.controller.ts`), registered in `AcademicModule`.

Faculty assessment is now classified as **partially connected**, not fully connected: Gradebook provides assessment definition, marking, moderation and result publication APIs, but student-facing submission and feedback APIs remain pending. The Faculty Workspace and Role Workspace filters now expose this partial state separately. These capability labels indicate an API-backed entry point only; they do not declare a whole module complete or replace end-to-end acceptance.


## MAC/MAD endpoint-to-console verification — 2026-12-13

A route/controller comparison shows that the platform audit console is API-backed: `MacPlatformAuditConsole` calls `/platform/mac/audit/events` and `/events/export`, both registered by `PlatformAuditReadController` in `PlatformAdminModule`. Its role-workspace capability is therefore now `connected`.

The remaining privileged console endpoints are not verified as registered API workflows in the current `AppModule` inventory: MAC demo-data management (`/platform/mac/demo-data`), MAC authorization-policy changes (`/platform/mac/authorization-policies`), MAC environment/Vercel synchronization and MAD overview (`/platform/mad/overview`). The backend currently registers platform grant inventory and audit-read controllers in `PlatformAdminModule`; `TenantDemoFixtureController` only consumes a MAC-approved dataset at `/tenant/demo-fixtures/:datasetId` and does not provide MAC dataset administration. These consoles remain explicitly API-pending. This distinction preserves MAC as the required platform control plane and MAD as required operational visibility without claiming missing endpoints are operational.


## Student Portal pending-service navigation guard — 2026-12-13

All six Student Portal service shortcuts (learning, assessment, academic records, finance, library, and communications) now remain visible but disabled while their dedicated student APIs are pending. Previously five of the six shortcuts navigated into generic domain workspaces despite explicitly disclosing that their student APIs were unavailable. This could imply an operational student workflow where only a navigation foundation existed. A regression test requires all six shortcuts to remain visible, disabled, free of navigation handlers, and labelled with their specific pending API integration. The API-backed released-results workflow remains available independently.
