# Workspace bootstrap status

## Established
- pnpm monorepo workspace boundaries for apps, services and packages.
- React/TypeScript/Vite frontend with Tailwind CSS and PWA plugin configuration.
- NestJS/TypeScript backend using the Fastify adapter.
- OpenAPI documentation endpoint and basic liveness endpoint.
- Initial CI workflow for dependency installation, typechecking and builds.

## Explicit limitations
- This is a development scaffold, not a production-ready platform.
- MongoDB driver dependency is present; connection lifecycle, configuration, tenant-safe repositories, schema/migrations and transactional outbox are not yet implemented.
- No authentication, RBAC/ABAC enforcement, MFA, audit pipeline or production secrets integration is implemented yet.
- PWA manifest is configured; offline data strategy, service-worker policies and durable synchronization are not implemented yet.
- No lockfile is committed yet. CI currently resolves dependencies with a non-frozen install; a generated and reviewed pnpm lockfile is required before enforcing frozen installs.
- Build/test/security results must be read from the actual GitHub Actions runs. A workflow file alone is not passing evidence.
