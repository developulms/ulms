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

A reproducible pnpm lockfile is proposed in [PR #18](https://github.com/developulms/ulms/pull/18). PR #18 is the current lockfile/frozen-install proposal. Its checks must be refreshed before merge; do not infer success from stale snapshots.

Do not merge PR #18 until the Dependency Graph setting is enabled and all required checks, including CodeQL, pass. PR #18 already includes the `pnpm install --frozen-lockfile` CI change. After it is merged, verify that `main` retains the frozen install and rerun a clean workspace validation.

## Current observed PR gate

At the latest refresh on 2026-12-03, implementation PRs #19, #20 and #21 have passing workspace CI, CodeQL and repository-governance runs, but Dependency Review fails for each because GitHub Dependency Graph is disabled. PR #18 and dependency-update PRs #1–#5 and #8–#9 also require fresh individual check review after Dependency Graph is enabled. No PR with a failing or pending required check is eligible for autonomous merge.
