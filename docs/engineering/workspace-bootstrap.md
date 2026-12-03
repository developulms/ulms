# Workspace bootstrap status

## Established
- pnpm monorepo boundaries for `apps/*`, `services/*` and `packages/*`.
- React/TypeScript/Vite frontend with Tailwind CSS v4 and PWA plugin configuration.
- Responsive multi-card ULMS workspace shell aligned with the approved visual direction.
- NestJS/TypeScript backend using the Fastify adapter.
- OpenAPI documentation setup and a basic liveness endpoint.
- GitHub Actions workflow for workspace installation, typechecking and builds.
- Repository governance workflow for required documentation.

## Verification
- Repository governance workflow has passed on the initial baseline commits.
- Workspace CI initially failed because setup-node caching required a lockfile that had not yet been committed. The cache setting was removed.
- Earlier workspace CI runs passed dependency installation, typechecking and build on the commits recorded above; those results do not verify current HEAD.
- A reproducible pnpm lockfile and frozen-install CI change are proposed in PR #16. On its current head, frozen installation, typecheck, workspace build and Node tests passed; repository governance passed. CodeQL remains in progress and Dependency Review fails because Dependency Graph is disabled.
- CI uses `pnpm install --no-frozen-lockfile` until the lockfile is merged. Switch to `pnpm install --frozen-lockfile` immediately after merge and verify a clean install.
- Workflow concurrency now cancels superseded runs for each workflow/ref to reduce stale queued work.

## Current module and verification accounting
- Atomic module catalog v0.1.0 contains 91 modules: 6 in progress, 0 fully implemented, 0 verified, 85 not started; 91 remain including in-progress work.
- CI has a dedicated Node test step. Current-head runs are queued and must complete before the latest changes are declared verified.

## Tenant-context implementation status
- Initial principal contract, fail-closed tenant membership guard, AsyncLocalStorage context service/interceptor and MongoDB filter-scope helper are committed.
- A bearer authentication guard and replaceable trusted-credential resolver contract are implemented. The default resolver rejects all credentials; no production identity provider or session lifecycle is configured.
- Tenant membership guard, AsyncLocalStorage context propagation and tenant-scoped collection boundary are implemented, including scoped CRUD/query operations, immutable tenant ownership and session propagation. Full domain-repository adoption and end-to-end cross-tenant verification remain outstanding.

## Current CI and repository gates
- PR #16's frozen install, typecheck, build and test steps passed; its governance check passed; CodeQL passed. Latest main-branch workflow runs remain pending, so current `main` is not marked verified.
- Dependency Review fails because GitHub Dependency Graph is disabled. Enable it under Settings → Code security and analysis; do not bypass this check.
- Branch protection/ruleset status cannot be read through the connected integration and remains not verified.
- PR #16 contains the reproducible pnpm lockfile and frozen-install CI update; it is not eligible for merge until all required checks pass.

## Current automated tests
- Node's built-in test runner is configured for the API workspace.
- Tenant context and membership guard, tenant query scoping, repository write protections, authentication guard, RBAC/ABAC evaluation, transaction topology/session handling, outbox writer, academic calendar validation and organization hierarchy validation have focused tests.
- The latest test suite must pass on current `main` before these foundations can be marked verified.

## Explicit limitations
- This is a development scaffold, not a production-ready platform.
- MongoDB connection lifecycle includes environment configuration, pool-size validation, startup ping and clean shutdown. Tenant registry, transactional outbox, academic-calendar and academic-organization schema migrations, explicit migration runner, controlled indexes, and replica-set transaction wrapper are committed. No production database migration has been executed.
- Authentication adapter boundary and fail-closed guard, route-level RBAC guard and tenant-aware ABAC evaluator are committed. No real identity provider, session lifecycle, MFA enrollment/challenge, audit pipeline or production secrets integration is configured.
- PWA manifest is configured; offline data strategy, service-worker policies and durable synchronization are not implemented.
- No production deployment, backup/restore, observability or disaster-recovery configuration exists yet.
- The UI shell is a foundation preview, not a full implementation of the approved ULMS screens or domain workflows.
