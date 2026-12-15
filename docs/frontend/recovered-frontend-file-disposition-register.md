# Recovered frontend parity — file-by-file disposition register

**Baseline:** recovered-repository comparison dated 2026-12-12.  
**Audit update:** source, active-test inventory and recovered-repository parity rechecked on 2026-12-14.  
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

## Student Portal integration-state disclosure — superseded by Phase 199 (2026-12-14)

The earlier six-shortcut description in `StudentReleasedResultsWorkspace.tsx` was superseded by the dedicated `StudentPortalNavigation.tsx` and `student-portal-navigation.mjs` registry. The active Student Workspace now exposes eight destinations exactly once: My learning, Assessments & Grades, Academic Records, Timetable & Attendance, Student Finance, Library Services, Notices & Messages, and Student Support. Learning, student assignment/submission/feedback and released results are partial API-backed capabilities; the other five destinations remain planned and open their scoped workspace foundations with explicit readiness labels. Academic Records anchors to the released-results section; the Assessment card routes to student Learning rather than staff Gradebook. The portal also mounts its independent student self-enrolment workspace. These are discoverability and bounded functional slices, not completion of all student services.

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


## Student assessment role-boundary guard — superseded by Phase 199 (2026-12-14)

The earlier disabled Assessment shortcut was superseded by the dedicated Student Portal navigation. The active Assessment card routes to the student Learning workspace, which contains student assignment discovery, submission/resubmission and instructor feedback; it never routes a student to the staff-facing Gradebook. Broader assessment and assessment-to-gradebook linkage remain pending. Regression coverage asserts the student-only route and absence of Gradebook navigation.

## Role-workspace capability inventory reconciliation — 2026-12-13

The academic-administration role catalogue previously labelled four API-backed destinations as pending. The capability metadata now identifies `academicStructure`, `admissions`, `courses` and `enrolment` as API-backed entry points, based on the active frontend route components and registered NestJS modules/controllers:

- Academic structure/curriculum: `CurriculumWorkspace` and `AcademicCurriculumController` (`services/api/src/academic/curriculum.controller.ts`), registered in `AcademicModule`.
- Admissions: `AdmissionsWorkspace` and `AdmissionsController` (`services/api/src/admissions/admissions.controller.ts`), registered in `AdmissionsModule`.
- Courses and offerings: `CourseOfferingWorkspace` and `AcademicCourseController` / `AcademicCourseOfferingController` (`services/api/src/academic/course-offering.controller.ts`), registered in `AcademicModule`.
- Staff-managed and student self-service enrolment: `EnrollmentWorkspace`, `StudentCourseRegistrationWorkspace`, and `StudentEnrollmentController` (`services/api/src/academic/student-enrollment.controller.ts`), registered in `AcademicModule`.

Faculty assessment is now classified as **partially connected**, not fully connected: Gradebook provides assessment definition, marking, moderation and result publication APIs, but student-facing submission and feedback APIs remain pending. The Faculty Workspace and Role Workspace filters now expose this partial state separately. These capability labels indicate an API-backed entry point only; they do not declare a whole module complete or replace end-to-end acceptance.


## MAC/MAD endpoint-to-console verification — updated 2026-12-14

The platform audit console is API-backed: `MacPlatformAuditConsole` calls `/platform/mac/audit/events` and `/events/export`, registered by `PlatformAuditReadController`. Platform grant inventory (`/platform/mac/grants`) is registered by `PlatformAdminGrantInventoryController`.

MAC demo-data administration is now API-backed: `PlatformDemoDataInventoryController`, `PlatformDemoDataFixtureTemplateController` and `PlatformDemoDataApprovalController` are registered in `PlatformAdminModule` under `/platform/mac/demo-data`. The approval controller exposes the pending queue, request, requester-only status, independent decision and separately authorized execution routes. The lifecycle is protected by privileged MFA, requester/approver separation, TEST/SANDBOX safeguards and transactional audit evidence (PR #429 and subsequent approval-response hardening).

MAC authorization-policy mutation (`/platform/mac/authorization-policies`), MAC environment configuration/Vercel synchronization and MAD aggregate overview (`/platform/mad/overview`) remain API-pending in the current `AppModule`. `TenantDemoFixtureController` is a separate tenant-scoped consumer, not the MAC administration API.

## Student Portal pending-service navigation guard — superseded by Phase 199 (2026-12-14)

The former six-shortcut disabled-navigation guard is no longer the active design. Phase 199 replaced it with eight destination cards and explicit `partial` / `planned` readiness. The five domains without student APIs (timetable/attendance, finance, library, communications and student support) are discoverable and route to their existing domain workspace shells, whose content explicitly states that APIs are pending and that no records or transactions are simulated. Learning and Assessment route to the student Learning workspace; Academic Records links to released results. Regression coverage in `student-portal-navigation.test.mjs` and `student-released-results-lifecycle.test.mjs` verifies this routing and truthful readiness. Do not restore the superseded disabled-card behavior or interpret navigation as workflow completion.






## Recovered-repository parity and current capability correction — Phase 210 (2026-12-14)

Rechecked both accessible `main` trees after the latest frontend merges. The recovered repository's 32-file `apps/web/src` baseline is not copied over the active implementation: the active tree has a broader modular workspace, dedicated domain components, strict API contracts and Node-based regression suites. The recovered OIDC provider and workspace navigation remain superseded by the single active `auth-client.ts` session owner and `App.tsx` / `workspace-navigation.mjs` registry; do not reintroduce duplicate providers or navigation owners. The recovered UI interaction-test gaps remain open as recorded above; the active Node/Vite SSR harness does not prove browser-level focus, keyboard, history, tenant-switch or full API interaction parity.

The current backend controller inventory confirms MAC demo-data administration has moved from API-pending to API-backed for inventory, standard template, independent approvals and approved execution. MAC environment/Vercel configuration, MAC authorization-policy mutation and MAD aggregate metrics remain unimplemented backend dependencies. Student Portal destination readiness is eight cards (three partial, five planned), not the superseded six-disabled-shortcut model. This register update corrects historical descriptions only; it does not change canonical module counts or claim whole-frontend completion.


## Fresh recovered-frontend tree comparison and MAD status correction — Phase 211 (2026-12-15)

Rechecked both accessible `main` Git trees after PR #498 merged. The compared active commit is `8e3624300a6a4e0ec3fa86acd56e799f56b09c38`.

| Exact-path inventory | Recovered `helloinnovators4/ulms` | Active `developulms/ulms` |
|---|---:|---:|
| Blob files under `apps/web/src/` | 25 | 224 |

The 12 recovered source paths absent by exact path are unchanged from the prior disposition inventory. The only directory-only difference in the earlier broad path comparison was the legacy `apps/web/src/auth/` directory; its OIDC provider and test files are already itemized above. Twelve additional active source paths now differ in content from their recovered counterparts: `App.tsx`, `GradebookWorkspace.tsx`, `MacAuthorizationPolicyConsole.tsx`, `MacDemoDataConsole.tsx`, `MacPlatformAuditConsole.tsx`, `MadOperationsOverview.tsx`, `PwaUpdatePrompt.tsx`, `StudentReleasedResultsWorkspace.tsx`, `TenantDemoFixtureConsumer.tsx`, `main.tsx`, `styles.css` and `ui/Primitives.tsx`. These differences remain review evidence, not instructions to overwrite the active implementation.

### Updated MAC/MAD capability disposition

The prior statement that MAD aggregate metrics remain API-pending is superseded by PR #497, merged as `2d9bf990a2d1ee1cb7ab2f1baba6c22d1d2e6cf0`. The current `MadOperationsOverview` is connected to the authenticated `GET /platform/mad/overview` aggregate endpoint. The endpoint exposes platform grant counts, pending demo-data approvals, active tenant memberships, isolated TEST/SANDBOX dataset counts and platform-admin audit outcomes for the preceding 24 hours, with verified platform-admin principal, recent MFA step-up, `audit.read`, aggregate-only output and transactional integrity-audit evidence.

This is one operational MAD slice, not completion of MAD. Live service telemetry, infrastructure/resource utilization, financial metrics, alerting and tenant drill-down remain outstanding. MAC environment configuration and Vercel synchronization, and MAC authorization-policy mutation, remain API-pending. The separate MAC demo-data inventory, approval and approved-execution workflows are API-backed as already recorded above.

### Completion boundary

The active frontend source inventory is substantially larger than the recovered snapshot, but source counts do not measure feature completeness. The 12-path disposition and component/browser interaction gaps remain open until the current components are exercised by supported browser-level tests. The generic domain workspace remains an honest API-pending foundation for finance, library, timetable/attendance, communications, student support and other not-yet-integrated domains; navigation must not be reported as operational workflow completion.
