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
- A subsequent workspace CI run passed dependency installation, typechecking and build on commit `b80cc5fc04fab410feeb57386122f12d098002c9`.
- A later web build-script adjustment was committed at `b5b8d87cd2d247c819224de0077085fa53c6858c`; its latest CI run must be checked before declaring the current HEAD verified.
- No frozen-lockfile guarantee yet. Generate and review `pnpm-lock.yaml`, then switch CI to `pnpm install --frozen-lockfile`.

## Current module and verification accounting
- Atomic module catalog v0.1.0 contains 91 modules: 5 in progress, 0 fully implemented, 0 verified, 86 not started; 91 remain including in-progress work.
- CI has a dedicated Node test step. Current-head runs are queued and must complete before the latest changes are declared verified.

## Tenant-context implementation status
- Initial principal contract, fail-closed tenant membership guard, AsyncLocalStorage context service/interceptor and MongoDB filter-scope helper are committed.
- The authentication/session guard is not yet implemented; protected routes intentionally reject requests until trusted request identity is established.
- Tenant-safe repositories, insert enforcement, aggregation scoping, background-job context, negative integration tests and full cross-tenant verification remain outstanding.

## Explicit limitations
- This is a development scaffold, not a production-ready platform.
- MongoDB connection lifecycle is scaffolded through a NestJS module/service with environment configuration, pool-size validation, startup ping and clean shutdown. Tenant-safe repositories, schemas/migrations, controlled indexes and transactional outbox are not implemented.
- Authentication adapter boundary and fail-closed guard, route-level RBAC guard and tenant-aware ABAC evaluator are committed. No real identity provider, session lifecycle, MFA enrollment/challenge, audit pipeline or production secrets integration is configured.
- PWA manifest is configured; offline data strategy, service-worker policies and durable synchronization are not implemented.
- No production deployment, backup/restore, observability or disaster-recovery configuration exists yet.
- The UI shell is a foundation preview, not a full implementation of the approved ULMS screens or domain workflows.
