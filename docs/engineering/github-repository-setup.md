# GitHub repository security and CI setup

Repository: [developulms/ulms](https://github.com/developulms/ulms)

## Required owner-side security setting

The Dependency Review workflow is configured and must remain a required security gate. The current failure is:

> Dependency review is not supported on this repository. Please ensure that Dependency graph is enabled.

This is a repository configuration failure, not evidence of a vulnerable dependency or a source-code test failure.

Owner action:
1. Open **Settings → Code security and analysis**.
2. Enable **Dependency graph**.
3. Enable **Dependabot alerts** where available.
4. Keep Dependency Review enabled; do not bypass, remove or mark the failed check successful.
5. Re-run Dependency Review for every affected open PR after enabling the graph.

The connected GitHub integration can inspect and update source files and pull requests, but it does not expose the repository security-analysis settings mutation. This setting remains owner-action required and must not be reported as completed.

## Current pull-request gate — 2026-12-03

Fresh workflow-run inspection of the current heads of PRs #30–#38 confirms:
- ULMS continuous integration: passed on all nine heads.
- CodeQL: passed on all nine heads.
- Repository governance: passed on all nine heads.
- Dependency Review: failed on all nine heads with the same disabled-Dependency-Graph message.
- All nine PRs are non-draft and GitHub reports them mergeable, but a failing required check means none is eligible for merge.

Affected PRs:
- #30 continuity recovery and module-count reconciliation
- #31 verified tenant context for background jobs
- #32 immutable authenticated-principal snapshots
- #33 immutable JSON snapshots for outbox events
- #34 immutable tenant execution-context snapshots
- #35 MongoDB transaction cleanup and retry-result tests
- #36 trusted-principal ABAC authorization
- #37 HTTP tenant-context interceptor lifecycle tests
- #38 tenant-bound route RBAC

Older dependency-update PRs #1–#5 and #8–#9 and lockfile PR #18 also require fresh, current-head evaluation; do not reuse historical check results.

## Branch and pull-request controls

Configure and verify branch protection or a repository ruleset for `main`:
- Require pull requests before merging.
- Require workspace validation, CodeQL, Dependency Review and repository governance checks.
- Require branches to be up to date before merging where practical.
- Require conversation resolution.
- Restrict force pushes and branch deletion.
- Apply equivalent rules to administrators where appropriate for the owner's operating model.

The connected integration cannot currently read the branch-protection endpoint. Active protection therefore remains **not verified** until confirmed in GitHub Settings.

## Lockfile and frozen installation

PR #18 proposes a reproducible pnpm lockfile and frozen-install CI. Its checks must be evaluated at the current head after Dependency Graph is enabled. Do not merge it based on earlier snapshots. After it is merged, verify that `main` retains `pnpm install --frozen-lockfile` and rerun clean workspace validation.

## Merge policy

Only merge non-draft PRs after reviewing their changes, confirming the head has not moved, and verifying that every required check has passed against the current head/base. Never weaken or bypass a security gate to obtain a green result.
