# Recovered frontend inventory and parity audit

**Audit date:** 2026-12-11  
**Development repository:** `developulms/ulms`  
**Recovered repository:** `helloinnovators4/ulms`  
**Scope:** `apps/web/src` top-level inventory and the recovered OIDC session-provider directory. This is a source inventory comparison, not a claim that either frontend is production-complete.

## Inventory result

The development repository currently has 124 entries directly under `apps/web/src`; the recovered repository has 23. Thirteen names are shared. The current development frontend is therefore not a simple subset of the recovered frontend: it has a substantially expanded application shell, module catalogue, role workspaces, preferences, device/offline workspace, MAC environment console, domain contracts and pure-function regression tests.

Shared source files include the application shell, Gradebook, MAC authorization/demo-data/audit consoles, MAD operations overview, PWA update prompt, student released-results workspace, tenant demo-fixture consumer, shared UI primitives, styles and entry point. Shared filenames do not prove behavioral parity; the implementation and tests must still be compared.

## Recovered-only frontend artifacts requiring explicit disposition

| Recovered artifact | Development counterpart / disposition |
|---|---|
| `WorkspaceNavigation.tsx` | Replaced by the expanded navigation registry and workspace-navigation helpers; compare route labels, destinations, keyboard/accessibility behavior and legacy URL compatibility before declaring parity. |
| `PlannedWorkspace.tsx` | Replaced by the current `DomainWorkspace` and workspace metadata/delivery-boundary approach; retain the explicit “not yet accepted” boundary and never imply that navigation is a working domain workflow. |
| `auth/OidcSessionProvider.tsx` | Replaced by `auth-client.ts`, `oidc-id-token.mjs` and the current application session state. The old provider must not be copied wholesale; compare security invariants and error/expiry behavior. |
| `App.spec.tsx` | Recovered application-shell/navigation/URL tests. Current equivalents are primarily pure Node tests and repository workspace-coverage checks; React component-level route tests are not currently present in `apps/web/src`. |
| `GradebookWorkspace.test.tsx` | 36 recovered component scenarios; detailed workflow list and adaptation requirements are recorded in `recovered-gradebook-parity-audit.md`. |
| `StudentReleasedResultsWorkspace.test.tsx` | Recovered component tests for authenticated self-service, result validation, cursor pagination, tenant changes and stale-response suppression; adapt to current React/session architecture. |
| `MacAuthorizationPolicyConsole.test.tsx` | Recovered privileged policy-console component tests; compare current policy console behavior and retain authorization-denial and no-optimistic-update coverage. |
| `MacDemoDataConsole.test.tsx` | Recovered demo-data governance component tests; preserve explicit approval, environment separation and audited control semantics. |
| `MadOperationsOverview.test.tsx` | Recovered operations-overview component tests; do not infer telemetry or platform-wide health from local presentation-only state. |
| `TenantDemoFixtureConsumer.test.tsx` | Recovered fixture-consumer component tests; retain tenant-boundary, synthetic-data and non-production protections. |
| `auth/OidcSessionProvider.test.tsx` | Recovered OIDC provider tests for unconfigured state, state/PKCE callback validation and one-time callback-value cleanup; adapt these to the current auth client. |

## OIDC security-parity review

The recovered OIDC provider implements authorization-code flow with PKCE S256, state and nonce, issuer-bound callback checks, discovery metadata validation, RS256 ID-token signature and claim verification, bearer-token checks, in-memory access-token storage, token expiry handling and sign-out cleanup.

The current development implementation is materially different and includes a centralized `auth-client.ts` plus `oidc-id-token.mjs`. The current auth client additionally validates pending authorization age, verifier/nonce bounds, redirect URI constraints, issuer consistency, token length and token lifetime bounds, and uses no-store/omit-credentials/error-on-redirect fetch settings for discovery and token exchange. The recovered provider's test scenarios should be adapted to this current design; do not reintroduce a parallel session provider or weaken current validation.

Acceptance must explicitly test:
- Missing/invalid OIDC configuration fails closed.
- PKCE state, verifier and nonce are one-time, issuer-bound and rejected on mismatch/expiry.
- Discovery endpoints and redirect URIs satisfy HTTPS/origin constraints.
- ID-token signature, issuer, audience, authorized party, expiry, issued-at, not-before and nonce are verified.
- Token response shape/type/lifetime is bounded.
- Access tokens are not persisted to local storage and expire/clear from in-memory session state.
- Sign-out and account/tenant changes clear scoped UI data and pending authorization state.
- Failed, malformed, replayed and stale callbacks never establish an authenticated session.

## Current development-only expansion

The development source inventory adds a wider set of components and utilities, including:
- Dedicated academic calendar policy and term-dependency workspaces.
- Device/offline and preferences workspaces.
- Faculty and role workspace discovery.
- Module catalogue and 91-module scope data.
- MAC environment configuration console and additional MAC/MAD contracts.
- Domain navigation, search/filter, released-results pagination/export/summary and test-fixture contracts.
- Broad pure Node regression tests for workspace navigation, role discovery, policy contracts, audit events, session contracts, result contracts and PWA/workspace coverage.

These additions are evidence of expanded frontend foundations, not proof that all 91 domain workflows are implemented. Phases 151–152 also connect all 16 canonical module workstreams and their selected module details to explicit operational workspace routes; route coverage is not domain workflow completion. The current 91-module coverage matrix remains the authoritative boundary for API-backed functionality and planned work.

## Required next steps

1. Preserve all current development-only components and helpers; do not replace the expanded frontend with the smaller recovered tree.
2. Compare the shared components' behavior and contracts, not only filenames.
3. Adapt the eight recovered component-test suites to the current React 19/Vite/auth architecture. The current web package runs Node's built-in test runner for `*.test.mjs`; the recovered Vitest/Testing Library tests cannot be counted as passing in the development branch.
4. Prioritize a supported React component/browser test harness so critical session, tenant-change, accessibility, MAC/MAD and domain workflow behavior can be tested at component level.
5. Keep each module's state honest: navigation coverage, reusable workspace foundations, API-backed workflows and accepted production capability are distinct statuses.
6. Reconcile all remaining frontend directories and documentation before declaring repository-wide frontend parity complete.

## Status

**Inventory comparison completed for `apps/web/src` top-level entries and recovered OIDC provider files. Behavioral parity remains incomplete.** This audit does not mark the frontend or any of the 91 modules complete.

## Recovered navigation destination parity

The recovered original frontend defined 38 primary workspace identifiers. The current application retains every destination through an explicit route mapping, including renamed identifiers: `tenant-management` and `tenant-lifecycle` map to `tenantLifecycle`; `identity-access` to `identityAccess`; `student-results` to `studentPortal`; `student-records` to `students`; `academic-structure` to `academicStructure`; `learning-content` to `learningContent`; `assessments` to `assessment`; `transcripts` to `records`; `timetable-attendance` to `timetableAttendance`; `student-services` to `studentServices`; `records-management` to `recordsManagement`; and `ai-gateway` to `aiGateway`. All 38 mappings are guarded by a frontend regression test against the current application view, navigation registry and page metadata. These route mappings preserve destination coverage, not completion of the underlying workflows.


## Current development checkpoint — 2026-12-12

- Current development main: `e6f1a7b4d85131b2ec5e7e9d5dbdff02cf352efe`.
- The current `apps/web/src` inventory is 124 direct entries; the original recovered inventory remains 23 direct entries. The current tree is a broader implementation and should not be replaced by copying the smaller original tree.
- Merged PR #305 connects the module catalogue's 16 workstreams to operational workspace routes; merged PR #306 connects module details in domain workspaces to the same canonical route registry. The 91-module catalogue remains a scope register, not a completion count.
- Merged Gradebook PRs #304 and #307 add versioned offering grading schemes and active-scheme mapping in weighted results. Immutable result snapshots, controlled official release and student history are still missing from the current API.
- The recovered Vitest/Testing Library component suites remain valuable acceptance requirements, but they are not currently executed by the development web package. A supported React component/browser test harness and adapted scenarios remain open.
- The `StudentReleasedResultsWorkspace` frontend calls `/academic/gradebook/me/released-result-history`; the current API controller does not yet expose that endpoint. The screen must remain classified as a frontend foundation until snapshot persistence and the authenticated student-history API are implemented and accepted.
