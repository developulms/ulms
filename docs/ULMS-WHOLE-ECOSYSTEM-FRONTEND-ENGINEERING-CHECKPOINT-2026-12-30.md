# ULMS Whole-Ecosystem Frontend Engineering Checkpoint — 2026-12-30

## Purpose

This checkpoint records a repository-evidence-based starting point for the autonomous, parallel whole-ecosystem frontend programme. It is not a completion declaration. A module is complete only after its implementation, integration, authorization and tenant-boundary checks, automated tests, live acceptance evidence, and documentation are verified.

## Repositories inspected

- Primary delivery repository: https://github.com/developulms/ulms (default branch: `main`).
- Recovered companion repository: https://github.com/helloinnovators4/ulms (default branch: `main`).

Both repositories are accessible to their connected GitHub accounts with push permission. Their roots and recursive Git trees were inspected on 2026-12-30. The repositories are not identical snapshots: the primary repository has a substantially larger current web-application source tree; the recovered repository contains extensive programme documentation and backend/API material. Do not overwrite either repository wholesale or assume branch parity. Reconcile by file-level evidence and preserve unique work from both.

## Verified frontend baseline in developulms/ulms

The primary repository contains a pnpm workspace and a React 19 + TypeScript + Vite web application at `apps/web`. Its scripts include type-checking, production build, PWA build verification, and Node test execution. The inspected source tree includes:

- A broad authenticated application shell and role/workspace navigation in `App.tsx`.
- A 91-entry module catalog in `module-catalog-data.ts`, with dependency references and acceptance criteria.
- Dedicated workspace components for admissions, curriculum, courses, enrolment, learning, gradebook, released results, student records, faculty/staff, finance, library, communications, institutional resources, devices/offline, hosting/deployment, AI education products, chat agent, MAC controls, and MAD operations.
- Focused frontend contract and workspace tests across multiple domains.
- PWA assets and provider-neutral deployment files, including Vercel, Netlify, Railway and Apache-related configuration.

The catalog parser found 91 module records across 16 workstreams. **All 91 records are currently labelled `In progress` in the primary repository's catalog.** This is a catalog classification, not proof that all 91 are implemented or accepted. The catalog acceptance descriptions themselves explicitly identify outstanding integration, persistence, audit/outbox, provider, replica-set, browser, and production acceptance work in several areas. No module should be marked verified solely because a screen or scaffold exists.

## Programme workstreams

Run these as parallel workstreams with shared contracts, dependency gates, and a single evidence register:

1. Platform and tenant foundations.
2. Identity and access management.
3. Academic administration.
4. Learning operations.
5. Grades and academic records.
6. Student, staff and faculty.
7. Finance and payments.
8. Library services.
9. Communication and notices.
10. Master Admin Console (MAC).
11. Master Admin Dashboard (MAD).
12. Integration and orchestration.
13. Developer ecosystem.
14. Offline and device capabilities.
15. Operations and reliability.
16. Reporting, search and data insights.

The 91-module catalog remains the scope authority. Preserve every module ID and dependency; do not silently merge, rename, omit, or downgrade requirements.

## Frontend engineering priorities

### A. Shared application foundations
- Maintain one authenticated shell, accessible navigation, deep-linkable workspace routes, tab lifecycle, responsive layouts, and consistent design tokens.
- Ensure loading, empty, error, forbidden, stale-session, and unavailable-service states are explicit and accessible.
- Keep tenant identity and authorization sourced from trusted server/session context; never treat client-selected tenant IDs or hidden UI controls as security boundaries.

### B. Domain workspaces
- Trace every catalog module to its route, workspace, API contract, authorization policy, tests, and acceptance evidence.
- Replace placeholder/demo-only interactions with authenticated API-backed workflows; clearly isolate synthetic demo fixtures from production data.
- Complete academic lifecycle dependencies across calendars, terms, curriculum, course offerings, enrolment, attendance, assessment, grade moderation, result release, transcripts, and student self-service.
- Complete operational workflows for admissions, finance, library, people, communications, research, quality, facilities, records, analytics, and search.

### C. MAC and MAD
- MAC is the privileged control plane for tenant lifecycle, platform configuration, feature/policy controls, environment references, integrations, hosting/deployment configuration, demo-data governance, and privileged operations.
- MAD is a read-oriented operational visibility plane for service health, tenant onboarding, usage, resources, audit signals, reliability, and platform metrics.
- Enforce privileged authorization, step-up/MFA, approval, immutable audit, and separation of duties server-side. Never expose secrets to browser code; MAC should manage references and provider-mediated secret operations.
- Provider support must use adapters and explicit capability checks. A configuration surface does not mean a hosting provider is connected or a deployment has succeeded.

### D. AI, integrations and device capabilities
- Treat AI education products and the chat agent as governed products with tenant-scoped data access, policy checks, traceability, human review where required, and auditable tool execution.
- Integrations require durable delivery, retries, idempotency, webhook verification, observability, and tenant-bound credentials.
- Offline/PWA support requires explicit cache classification, tenant/session-bound invalidation, durable sync conflict handling, and device registration/revocation. Never cache privileged or sensitive responses by default.

### E. Quality and release gates
For each module, maintain evidence for:
1. Requirement and dependency traceability.
2. UI route and accessible workflow.
3. API contract and server-side authorization.
4. Tenant isolation and negative cross-tenant tests.
5. Unit/contract/integration tests.
6. Real MongoDB replica-set acceptance where transactions or persistence require it.
7. Browser acceptance for critical user journeys.
8. Operational monitoring, audit and recovery behaviour.
9. Documentation and deployment compatibility.

A module can move to verified only when all applicable gates pass and evidence is linked. Record blocked gates honestly; do not infer acceptance from code presence.

## Immediate execution sequence

1. Build a complete 91-module route-to-component-to-API-to-test traceability report from the repository, identifying missing, placeholder, duplicate, inaccessible, or untested routes.
2. Reconcile the 16 workstreams and their module dependencies against the recovered repository's execution registers and the primary repository's actual code.
3. Prioritize cross-cutting blockers first: trusted tenant/session context, server-side authorization, shared audit/outbox, API contract consistency, and reliable test infrastructure.
4. In parallel, advance independent frontend/API slices for each domain; integrate through versioned contracts and shared UI primitives.
5. Run the existing typecheck, production build, PWA verification, and test suite; fix failures before claiming a verified increment.
6. Publish per-workstream execution records and update both repositories through file-level reconciliation. Keep the two repositories equally updated without destructive mirroring.

## Increment recorded on 2026-12-30 — module-aware workspace navigation

The catalog-to-workspace resolver was refined in both repositories. Specific module identifiers now open the closest existing workspace rather than falling back to a broad workstream destination. This includes academic organizations/curriculum, learner learning/content/assessment/attendance, gradebook and transcript records, MAC environment controls, MAD operational visibility, and operations reporting. The resolver still fails closed for unknown identifiers and preserves all 91 catalog module IDs.

The primary repository adds focused Node tests for academic, learning/records, MAC/MAD/operations routing, fallback behaviour, and the invariant that every catalog module has a route. The companion repository receives the same resolver source; its frontend uses a different test runner, so the primary Node test file was not copied into that distinct test setup.

Validation at commit `d6f33e813f173db76bd6d7e235423844ab1de273`: GitHub Actions repository governance passed; the continuous-integration workflow was running its MongoDB replica-set setup before dependency installation, typecheck, build and test stages; frontend hosting validation and CodeQL were also running. No passing test/build result is claimed until those workflows finish.

## CI evidence confirmed on 2026-12-30

The primary repository's code increment at `d6f33e813f173db76bd6d7e235423844ab1de273` passed the complete `ULMS continuous integration` workflow (run 52776943907): three-member MongoDB replica-set startup, authenticated worker-role MongoDB setup, frozen-lockfile dependency installation, typecheck, workspace build and automated tests all completed successfully. The `ULMS frontend hosting validation` workflow (run 52776943876) also passed frontend typecheck, PWA build verification, production container build and container health endpoint verification. The subsequent documentation-only checkpoint commit `64670ef0d2ec687eeb890f026a1646170de09120` also passed CI, CodeQL and repository governance (run 52777075548, 52777075501 and 52777075406 respectively).

These are repository-level automated validation results. They do not establish production deployment, external provider account connectivity, live browser acceptance for all module workflows, or completion of all 91 module acceptance criteria.

## Finance frontend increment — 2026-12-30

The finance fee-schedule form now runs a dedicated client-side preflight before sending a draft: identifier/date validation, bounded line count, unique line codes, trimmed descriptions, integer minor-unit amounts, bounded due offsets and safe aggregate totals. The authenticated finance API remains authoritative for supported ISO 4217 currencies, tenant currency policy, programme/term references, permissions and persistence.

The student account ledger now formats integer minor-unit balances using each ISO currency's standard fraction digits instead of assuming every currency has two decimal places. This covers zero-decimal currencies such as JPY and three-decimal currencies such as KWD. The formatter rejects unsupported currency codes and unsafe amounts.

Focused Node tests were added for both increments in both repositories. The initial CI run exposed a test assumption: `Intl.NumberFormat` accepts syntactically valid but non-ISO three-letter codes. The formatter was corrected to use the same runtime-supported ISO currency set as the API policy, and the test was updated accordingly. CI/typecheck/test workflows are being rerun against the corrected commits; no passing result is claimed for this increment until those runs finish.

## Current evidence limitations

This checkpoint verifies repository access, root/tree structure, the primary web package scripts, selected frontend source files, the 91 catalog entries/status labels, and the successful CI/PWA/container validation described above. It does **not** establish that a live browser preview is running, that production services or hosting accounts are connected, or that all 91 workflows are operational. Those require environment-specific acceptance evidence.

## Reporting rule

Every future progress report must distinguish: implemented, integrated, automated-tested, replica-set-tested, browser-accepted, deployed, and verified. Report only states supported by current evidence.


## Follow-up execution evidence — 2026-12-31

- Recovered companion PR #486, which corrects two frontend test files to register suites with Vitest rather than Node's test runner, was merged after its exact-head checks completed successfully. Merge commit: `ab95d0ec30255ee6515fda45e9a65a44b2b05f65`. The merge triggered fresh companion-repository CI, CodeQL, dependency audit, repository governance and frontend hosting validation; these post-merge runs were queued at the time of this update and are not yet reported as passing.
- Primary PR #1372 contains the corresponding two-file Vitest registration correction. Its first CI run failed because Vitest reported no test suite in `currency-minor-units.test.mjs` and `finance-fee-schedule-input.test.mjs`. The PR head files were then inspected and do import Vitest's `it`; the failed CI job was re-run against the same exact head SHA. The rerun is queued/in progress, so no passing result is claimed yet.
- Companion PR #484 (module-specific navigation) remains open and is not merged: its CI verification run failed. It must be rebased/revalidated against the newly updated mainline and pass required checks before merge.

These are concrete repository/CI maintenance increments, not evidence that the full frontend or any additional atomic module is complete. The 91-module scope, 16 parallel workstreams and all module acceptance gates remain in force.


## CI root-cause correction — 2026-12-31

The primary frontend test registration PR #1372 was investigated from the failed GitHub Actions job logs. The actual failure was not an assertion regression: the two added tests imported `vitest`, while the web workspace's configured test command is `node --test src/*.test.mjs` and Vitest is not an available dependency in that workspace. Both test files now import `it` from Node's built-in `node:test` module, matching the existing runner.

Correction commits on the PR branch:
- `3aec3263eeca06fabcdb371d89d58c274861257c` — currency minor-unit test.
- `1c02008a8a7a5c212fdb16355d9c430b7eb404d3` — finance fee-schedule test and current PR head.

The PR title/body were corrected to describe the actual Node test-runner fix. New workflow runs 52857300403 (continuous integration), 52857300334 (frontend hosting validation), 52857300444 (CodeQL), 52857300378 (dependency review) and 52857300419 (repository governance) were queued for the new head. They were still queued at this checkpoint; no green result or merge is claimed. PR #1372 remains open pending required checks.


### Dual-repository test-runner distinction

The recovered companion PR #484's failed CI run was separately inspected. Its web test command is `vitest run --environment jsdom`, unlike the primary repository's `node --test src/*.test.mjs`. Its "No test suite found" failures therefore justify Vitest `it` imports in the companion repository, while the primary repository requires Node's `node:test` imports. Do not copy this test-runner fix mechanically across repositories. Companion PR #484 remains unmerged because its full ULMS CI run failed; the exact failed run must be revalidated before merge.


## Superseding execution update — 2026-12-31 (latest verified state)

This section supersedes earlier statements above about PR #1372 and the related test-runner fix.

- Primary PR #1372 was merged after all six exact-head checks completed successfully: CI workspace install/typecheck/build, frontend hosting/PWA/container validation, CodeQL, dependency review and required governance. Merge commit: `de9629260a5cfaba12f1edb81a889ffdeb2e4ee9`. The two test files use Node's built-in `node:test`, matching the primary web package's `node --test src/*.test.mjs` script.
- Companion PR #486's merge commit `ab95d0ec30255ee6515fda45e9a65a44b2b05f65` has completed post-merge CodeQL, build/PWA/container validation, canonical-register verification, general verification and MongoDB replica-set checks successfully. The dependency-audit check was cancelled, not passed; do not describe the entire post-merge workflow set as green.
- Companion PR #484 remains open and unmerged. Its exact-head verification run `52811623152` failed in the Vitest workspace: Vitest reported no test suite in `currency-minor-units.test.mjs` and `finance-fee-schedule-input.test.mjs`. The companion workspace uses `vitest run --environment jsdom`, so its tests require Vitest suite registration. The MongoDB replica-set job, CodeQL, dependency audit, build/PWA/container validation and canonical-register checks passed on that head. The observed failing files were not present in the PR head's Git tree when re-inspected, so the failure's source/reproducibility must be reconciled before changing code or rerunning; do not assume the primary repository's Node-runner fix applies.
- No production deployment, full browser acceptance, provider-account connectivity, or completion of all 91 modules is claimed. Continue all 16 workstreams and record module status only against explicit implementation and acceptance evidence.


## Student portal navigation hardening — 2026-12-31

The student portal's destination resolver previously returned a workspace target directly from the supplied `destination.view` string. It now uses a fixed eight-destination learner allowlist and returns no route for malformed, unknown, prototype-related or privileged platform destinations. Extra caller-supplied fields cannot change a registered route. The React navigation component omits unresolved destinations rather than rendering a clickable fallback. The regression suite checks the student results anchor target and confirms that platform-only destinations (MAC, MAD, platform operations, identity, tenant lifecycle, developer and hosting) are not reachable through this resolver.

Primary repository: PR #1373 passed all six exact-head checks (CodeQL, required governance documents, dependency review, TypeScript/JavaScript analysis, workspace install/typecheck/build and PWA/container validation) and was squash-merged. Merge commit: `a5618d1cb89b70360296da0368235b74acc61ec6`.

Recovered companion repository: equivalent code and Vitest regression coverage are submitted in PR #487. At this checkpoint, TypeScript/JavaScript analysis and canonical-register checks passed; Vitest, replica-set and PWA/container checks were still running. Its dependency audit failed on existing high-severity advisories affecting transitive `ws` and `js-yaml` dependencies (17 total findings: 4 high, 11 moderate, 2 low). The dependency audit is not caused by the navigation change, but remains a required security gate; PR #487 is not merged until the complete required check set is green.

This change is frontend navigation defense-in-depth only. Backend authorization, trusted tenant context and service enforcement remain authoritative. It does not mark the student-services workstream complete or imply that planned student services are integrated.
