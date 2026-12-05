# Dependency security remediation — 2026-12-05

## Findings

The GitHub Dependency Review job for the frozen-lockfile workstream identified three affected dependency families in the resolved workspace graph:

1. `@fastify/middie@9.0.3` — critical request-path and authentication-bypass advisories. The dependency is used transitively by the NestJS Fastify adapter.
2. `vite@7.0.6` — high-severity development-server path and file-handling advisories.
3. `@tailwindcss/oxide@4.1.11` — resolved `tar@7.5.24`, which was affected by multiple high-severity archive extraction advisories.

4. `glob@11.0.1` — high-severity CLI command-injection advisory. The root pnpm override pins the affected 11.0.1 line to patched `glob@11.1.0`; the regenerated lockfile removes the stale vulnerable 11.0.1 package record.


5. `js-yaml@4.1.0` — high-severity YAML parsing denial-of-service advisories. The root pnpm override pins this dependency line to patched `js-yaml@4.3.2`; the lockfile now resolves the patched version.
6. `lodash@4.17.21` — high-severity code-injection advisory GHSA-r5fr-rjxr-66jc (CVE-2026-4800) affecting `_.template` imports-key validation. The root override pins lodash to `4.18.1`; the current lockfile removes the vulnerable 4.17.21 package and snapshot entries.
7. `path-to-regexp@8.2.0` — high-severity denial-of-service advisory GHSA-j3q9-mxjg-w52f (CVE-2026-4926) caused by sequential optional route groups. The root override is version-scoped to `path-to-regexp@8.2.0` and resolves to patched `8.4.2`; other major/minor lines are not globally forced.

## Remediation

- Upgrade `@nestjs/platform-fastify` to 11.2.9 and Fastify to 5.12.8, resolving the Nest Fastify middleware-bypass advisories; pin `@fastify/middie` to 9.3.10 through a root pnpm override and update the lockfile integrity and dependency snapshots.
- Upgrade Vite to 6.4.6, a patched Vite 6 release supported by the current React, Tailwind and PWA plugin peer ranges.
- Upgrade `@tailwindcss/vite`, `tailwindcss`, `@tailwindcss/node` and `@tailwindcss/oxide` together to 4.3.5. The new oxide package no longer resolves the affected `tar@7.5.24` dependency.
- Remove vulnerable package resolutions from the lockfile rather than leaving unused vulnerable versions in the graph, including stale orphan package records.
- Apply only a version-scoped `path-to-regexp@8.2.0` override to `8.4.2`, preserving independent 8.4.x and 9.x dependency lines already resolved elsewhere in the graph.
- Enforce `pnpm install --frozen-lockfile` in CI so manifest/lockfile drift fails before build and test steps.
- Remove CI self-mutation and lockfile-push logic. CI uses read-only repository permissions; dependency lockfile changes are committed through the reviewed GitHub App workflow.

## Verification requirements

The final PR #51 head was `a5d1189056f95dcbbb04e85bc9efd00ab46fad69`, merged as `4f4291d09b9bdd12c0cc539ff334fbdecd4d06b0`. Dependency Review initially identified lodash 4.17.21 and path-to-regexp 8.2.0 in successive runs; the lockfile and targeted overrides were corrected and the final exact head passed all five checks:
- Frozen pnpm install.
- Typecheck and workspace build.
- Full workspace tests, including the MongoDB replica-set integration test.
- CodeQL and repository governance.
- GitHub Dependency Review.

Verified final checks on the exact merged head: frozen-lockfile CI (install, typecheck, build and tests), Dependency Review, CodeQL, TypeScript/JavaScript analysis and repository governance — all successful. Main-branch CI also passed after merge; main-branch CodeQL was still running at the time of this documentation update.

Do not bypass Dependency Review or treat a package override alone as proof of remediation. Production deployment still requires the same dependency graph to be installed and scanned by the production build pipeline.
