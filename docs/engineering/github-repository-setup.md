# GitHub repository security and CI setup

Repository: [developulms/ulms](https://github.com/developulms/ulms)

## Required owner-side security setting

The Dependency Review workflow is correctly configured to fail on high-severity dependency changes. GitHub Actions currently reports:

> Dependency review is not supported on this repository. Please ensure that Dependency graph is enabled.

This is a repository security setting, not a source-code or dependency finding. Enable it in the repository owner interface:

1. Open **Settings → Code security and analysis**.
2. Enable **Dependency graph**.
3. Enable **Dependabot alerts** where available.
4. Keep dependency review enabled; do not bypass or mark its failed check as successful.
5. Re-run the failed Dependency Review checks after enabling the graph.

The connected GitHub integration can read and write repository source files and pull requests, but the available integration actions do not expose the security-analysis settings mutation. Therefore this setting is explicitly owner-action required; it must not be reported as completed.

## Branch and pull-request controls

Configure and verify branch protection or a repository ruleset for `main`:
- Require pull requests before merging.
- Require the workspace validation, CodeQL, dependency review and repository governance checks.
- Require branches to be up to date before merging where practical.
- Require conversation resolution.
- Restrict force pushes and branch deletion.
- Apply equivalent rules to administrators where appropriate for the owner's operating model.

The connected integration cannot currently read the branch-protection endpoint, so the active protection state remains **not verified** until confirmed in GitHub Settings.

## Lockfile and frozen installation

A reproducible pnpm lockfile is proposed in [PR #13](https://github.com/developulms/ulms/pull/13). On PR #13, the frozen pnpm install, typecheck, workspace build, and Node test suite passed; repository governance passed. CodeQL was still running at the latest check. Dependency Review failed solely because the Dependency Graph is disabled.

Do not merge PR #13 until the Dependency Graph setting is enabled and all required checks, including CodeQL, pass. After the lockfile is merged, change CI installation from `pnpm install --no-frozen-lockfile` to `pnpm install --frozen-lockfile` and verify a clean install.

## Current observed PR gate

At the latest audit, open dependency-update PRs #1–#5, #8–#9 and lockfile PR #13 are gated by Dependency Review, which fails while Dependency Graph is disabled caused by the same disabled Dependency Graph setting. No PR with a failing required check is eligible for autonomous merge.
