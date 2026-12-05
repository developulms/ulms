# Workspace bootstrap status

## Established
- pnpm monorepo boundaries for `apps/*`, `services/*` and `packages/*`.
- React/TypeScript/Vite frontend with Tailwind CSS v4 and PWA plugin configuration.
- Responsive multi-card ULMS workspace shell aligned with the approved visual direction.
- NestJS/TypeScript backend using the Fastify adapter.
- OpenAPI documentation setup and a basic liveness endpoint.
- GitHub Actions workflow for workspace installation, typechecking, build and API tests.
- Repository governance workflow for required documentation.

## Verification and current CI snapshot — 2026-12-03
- The latest inspected heads of PRs #30–#38 each pass ULMS continuous integration, CodeQL and repository governance.
- Dependency Review fails on all nine inspected heads because GitHub Dependency Graph is disabled for the repository. The workflow reports that Dependency Review is unsupported until Dependency Graph is enabled.
- This common failure is a repository security configuration blocker, not a test or CodeQL failure. Enable Dependency Graph under Settings → Code security and analysis, then rerun Dependency Review. Do not bypass the gate.
- PR #18 contains the reproducible pnpm lockfile and frozen-install CI proposal. Its current-head checks must be re-evaluated after the repository setting is corrected; historical run results are not sufficient.
- Branch protection/ruleset state for `main` cannot be read through the connected integration and remains **not verified**.
- A green PR workflow does not establish that current `main` is verified, that a production deployment exists, or that a production database has been validated.

## Current module accounting
- Atomic module catalog v0.1.0: 91 modules.
- In progress: 6 (PLT-001, PLT-005, IAM-003, IAM-004, ACA-001 and INT-003).
- Fully implemented: 0.
- Verified: 0.
- Planned/not started: 85.
- Remaining: 91, including in-progress work.
- Scaffolds, shared infrastructure and test-only changes do not count as completed product modules.

## Tenant-context and identity implementation status
- The main branch contains initial principal contracts, fail-closed tenant membership enforcement, AsyncLocalStorage context propagation and tenant-scoped MongoDB access foundations.
- A bearer authentication guard and replaceable trusted-credential resolver contract exist. The default resolver rejects credentials; no production identity provider or session lifecycle is configured.
- Tenant membership guards and tenant-scoped collection boundaries have focused tests. Full domain-repository adoption and end-to-end cross-tenant verification remain outstanding.
- Additional hardening is proposed in open PRs #31, #32, #34, #36, #37 and #38. These changes must not be described as merged or part of main until their PRs are merged.

## Current automated tests
- Node's built-in test runner is configured for the API workspace.
- Focused tests cover tenant context and membership guard, tenant query scoping, repository write protections, authentication guard, RBAC/ABAC evaluation, transaction topology/session handling, outbox writer, academic calendar validation and organization hierarchy validation.
- Additional regression coverage is proposed in open PRs #35 and #37. Test coverage is not equivalent to live MongoDB replica-set integration or production validation.

## Explicit limitations
- This is a development scaffold, not a production-ready platform.
- No production database migration has been executed or live replica-set integration verified.
- No real identity provider, session lifecycle, MFA enrollment/challenge, audit pipeline or production secrets integration is configured.
- PWA manifest is configured; offline data strategy, service-worker policies and durable synchronization are not implemented.
- No production deployment, backup/restore, observability or disaster-recovery configuration exists yet.
- The UI shell is a foundation preview, not a full implementation of the approved ULMS screens or domain workflows.
