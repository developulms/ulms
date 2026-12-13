# Recovered frontend and component-test parity — Phase 163

**Date:** 2026-12-13  
**Repository:** https://github.com/developulms/ulms  
**Comparison source:** https://github.com/helloinnovators4/ulms  
**Compared development head:** `0fce8d0fb85a2ff45519efd87cfb9d8fd18a3914`

## Purpose

Record the exact frontend paths present in the recovered original repository but absent under the same paths in the active development repository. A path difference is not automatically a functional loss: replacements and equivalent behavior must be assessed. This register prevents the remaining component-test parity work from being hidden by aggregate file counts.

## Inventory snapshot

| Measure | Recovered original | Active development |
|---|---:|---:|
| Tracked files | 374 | 529 |
| `apps/web/` files | 32 | 173 |
| `docs/` files | 0 | 107 |

The active repository has 12 original frontend paths absent by exact path. The current repository's larger frontend inventory does not by itself establish behavioral parity.

## Original paths and disposition

| Original path | Type | Current evidence / disposition | Required action |
|---|---|---|---|
| `apps/web/src/PlannedWorkspace.tsx` | Component | Current `DomainWorkspace.tsx` and `App.tsx` provide domain destinations and explicit API-pending boundaries; not a same-file replacement. | Compare every original status/empty-state behavior against current domain workspace and retain any missing transparent boundary. |
| `apps/web/src/WorkspaceNavigation.tsx` | Component/navigation | Current `workspace-navigation.mjs`, `workspace-preferences.mjs`, `App.tsx` and their Node tests provide the replacement navigation model. | Maintain route/group/filter parity and verify all 91 catalogue entries remain reachable. |
| `apps/web/src/auth/OidcSessionProvider.tsx` | Authentication provider | Current `auth-client.ts`, OIDC configuration/callback/token-validation modules and `App.tsx` implement a different session architecture. | Preserve security properties while checking callback, cancellation, expiry, logout, tenant switch and provider lifecycle behavior. Do not reintroduce a competing provider without an architectural need. |
| `apps/web/src/App.spec.tsx` | Component test | No exact-path replacement; current app-routing tests are Node tests, not React DOM rendering tests. | Restore browser/component-level coverage using the current test stack. |
| `apps/web/src/GradebookWorkspace.test.tsx` | Component test | Contract, lifecycle and workflow Node tests exist; they do not prove rendered interaction parity. | Add component-level tests for authenticated loading, score entry, moderation, error, stale response and permission states. |
| `apps/web/src/MacAuthorizationPolicyConsole.test.tsx` | Component test | Current policy contract tests exist; no exact rendered-console test. | Add component-level denial, approval, validation and stale-session tests. |
| `apps/web/src/MacDemoDataConsole.test.tsx` | Component test | Current demo-data console and contract tests exist; no exact rendered-console test. | Add component-level tests for fail-closed access, metadata display, safe enable/disable/hide/remove flows and production-environment denial. |
| `apps/web/src/MadOperationsOverview.test.tsx` | Component test | Current MAD contract tests exist; no exact rendered-overview test. | Add rendered tests for verified-session gating, aggregate-only metrics, freshness, stale-session clearing and unavailable telemetry. |
| `apps/web/src/StudentReleasedResultsWorkspace.test.tsx` | Component test | Current released-results contract, pagination, lifecycle and export tests exist; no exact rendered-workspace test. | Add component tests for authentication, pagination, filtering, export, stale requests and empty/error states. |
| `apps/web/src/TenantDemoFixtureConsumer.test.tsx` | Component test | Current fixture contract/context tests exist; no exact rendered-consumer test. | Add rendered tests for verified tenant selection, read-only fixture display and cross-tenant/session reset. |
| `apps/web/src/auth/OidcSessionProvider.test.tsx` | Authentication component test | Current OIDC configuration, callback and ID-token unit tests exist for the replacement modules. | Add integration/component tests around the current `auth-client.ts` sign-in callback and session lifecycle; do not test the removed provider API. |
| `apps/web/src/ui/Primitives.spec.tsx` | Component test | Current shared `ui/Primitives.tsx` exists, but no equivalent rendered primitive test file was found. | Add accessibility and rendering tests for semantic feedback, labels, keyboard navigation, tabs and responsive primitives. |

## Test-framework compatibility note

The recovered component tests use Vitest, jsdom and Testing Library. The current `apps/web/package.json` test command uses Node's built-in test runner over `src/*.test.mjs`; its dependencies do not currently include Vitest, jsdom or Testing Library. The old TSX tests cannot simply be copied into the current test command.

Before restoring these tests, choose and pin a compatible component-test stack, update the lockfile reproducibly, and wire it into CI. Keep existing dependency-free Node contract tests. Avoid adding an unverified second test framework or committing tests that CI does not execute.

## Verified CI snapshot at comparison head

At `0fce8d0f`, the latest visible runs for the active main branch reported:
- ULMS continuous integration #1575: completed / success.
- CodeQL #1562: completed / success.
- Repository governance #1596: completed / success.

These checks validate the current configured pipelines; they do not close the component-test parity gaps listed above or establish that all 91 modules are complete.

## Next implementation sequence

1. Establish the supported React component-test stack and CI execution before porting TSX tests.
2. Restore/adapt the nine original component/auth test suites against the current components and `auth-client.ts`, preserving security and tenant-isolation assertions.
3. Add rendered tests for the shared primitives and domain navigation.
4. Continue end-to-end vertical slices from the Phase 162 gap audit; prioritize student registration/admissions hand-off, Gradebook lifecycle and learning workspace before adding disconnected screens.
5. Update the frontend coverage matrix and module register only when each capability has real API, authorization, error/concurrency handling and acceptance evidence.

## Completion rule

This phase is a parity inventory and execution record, not a claim that the missing tests have been restored or that the frontend is complete. A replacement is accepted only after its behavior is demonstrated by automated tests and its API/security boundaries are verified.


## Implementation progress — first executable rendering check

Added `apps/web/src/ui-primitives-render.test.mjs` on this phase branch. It uses the already-installed Vite SSR transform and React DOM server renderer, so it does not introduce a second test framework or unpinned dependencies.

The smoke test renders the existing shared primitives and asserts semantic headings/sections, status feedback roles, required form labels and descriptions, validation state, table captions/column scope/empty state, and tablist/tab/tabpanel relationships.

**Boundary:** this is server-rendered markup coverage. It does not exercise browser interactions, focus movement, keyboard tab switching, responsive breakpoints or asynchronous state. Those still require browser/component interaction coverage and remain open. The original nine suites are not yet restored.


## Additional executable security-boundary checks

Added two dependency-free Node source-contract suites to the phase branch:

- `mac-authorization-policy-console.test.mjs`: checks fail-closed administrator-session gating, independent approval before single-use application, bearer-session binding, no browser cookies, no-store responses and stale-session rejection.
- `mad-operations-overview.test.mjs`: checks administrator-session gating, validated aggregate-only read access, read-only behavior, prior-session data clearing, stale-response rejection and unavailable-service handling.

These are source-contract regression checks, not React DOM interaction tests. They strengthen CI coverage of the existing MAC/MAD boundaries without claiming to replace the recovered TSX suites. Browser interaction, focus/keyboard behavior, and live API acceptance remain outstanding.


## Domain-workspace server-render smoke coverage

Extended the existing Vite SSR test to render the current Admissions, institutional Enrolment, and Student Course Registration workspaces with a non-networking request stub. This verifies that the primary academic journey screens can be imported and produce their expected headings and core workflow panels during server rendering.

This remains a render smoke test only. React effects are not run by server rendering; it does not prove browser event behavior, API authorization, applicant-to-student provisioning, tenant membership creation, or end-to-end enrollment acceptance. In particular, accepted-admission-to-student provisioning still needs a backend-owned atomic workflow and a corresponding frontend integration; the current frontend must not simulate this by chaining non-atomic resource creation and identity-link calls.


## Expanded workspace render smoke coverage

Extended the Vite SSR suite to import and render the course/offering register, curriculum, faculty navigation, institutional resource register, Gradebook, device-readiness workspace, academic calendar policy workspace and MAC environment configuration screen. Assertions verify that each produces its expected primary workspace heading in a server-rendered pass.

The MAC environment screen explicitly remains a documented integration gap: its own UI states that the backend has no environment control-plane or Vercel synchronization API. No browser-side environment storage, secret exposure, or simulated synchronization has been introduced. Completing that capability requires a secured backend control plane and an authorized secret-management/Vercel provider integration.


The first CI run after expanding the SSR coverage exposed two test-harness defects rather than application typecheck/build failures: the isolated Vite server did not load the app's PWA plugin (so the virtual PWA module could not resolve), and the render assertions expected post-effect data states even though SSR intentionally renders initial loading states. The test now loads the real Vite configuration and asserts the actual initial SSR loading/entry markup. The follow-up CI run is required to verify this correction.


## Planned-domain workspace coverage

Added a separate SSR regression pass across all 22 planned-domain views in DomainWorkspace. Each view must render its API-not-connected warning, authoritative-record section, explicit API-pending state and module-scope tab. This protects the user-facing distinction between a navigable workspace foundation and a live, API-backed business workflow. It is not counted as feature completion or browser-interaction acceptance.
