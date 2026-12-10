# GitHub repository security and CI setup

Repository: [developulms/ulms](https://github.com/developulms/ulms)

## Dependency Review status

Dependency Review remains a required security gate. Earlier workflow runs failed because GitHub reported that Dependency Graph was unavailable. After the subsequent repository check refresh, Dependency Review has passed on the recently merged PR heads (#38, #42–#46) and the refreshed PR #43–#45 work. The previous failure is therefore no longer reproducing on current work.

Keep Dependency Review enabled and required. Do not bypass or mark a failed check successful. If the disabled-graph error recurs, the repository owner should inspect **Settings → Code security and analysis** and confirm Dependency graph is enabled. The connected GitHub integration cannot read or change that repository setting directly.

## Current merged verification

The following implementation PRs were merged only after all required checks passed on their exact heads:
- #31, #34, #35, #38 and #39 — tenant job context, immutable tenant context, MongoDB replica-set CI, authentication/RBAC and documentation.
- #42–#45 — ABAC decision-boundary hardening, tenant/outbox repository boundary, HTTP interceptor lifecycle tests and system-worker identity/audit foundation.
- #46 — roadmap status reconciliation.

PR #35's live MongoDB replica-set CI run passed 54 API tests with zero failures and zero skips. This verifies the CI test replica set, not production failover or operational readiness.

Older PRs #18, #20, #22, #23, #25–#28 and #30 must be refreshed and assessed individually. Do not reuse historical check results or infer merge eligibility from a stale base/head snapshot.

## Branch and pull-request controls

Configure and verify branch protection or a repository ruleset for `main`:
- Require pull requests before merging.
- Require workspace validation, CodeQL, Dependency Review and repository governance checks.
- Require branches to be up to date before merging where practical.
- Require conversation resolution.
- Restrict force pushes and branch deletion.
- Apply equivalent rules to administrators where appropriate for the owner's operating model.

The connected integration cannot currently read the branch-protection endpoint. The live branch metadata currently reports `protected: false` and disabled required status checks. Active protection is therefore **disabled**, not merely unverified. The connected integration can read this branch-level status but does not expose a safe branch-protection/ruleset write operation; the repository owner must configure the rules in GitHub Settings.

## Lockfile and frozen installation

PR #18 proposes a reproducible pnpm lockfile and frozen-install CI. Its checks must be evaluated at the current head after Dependency Graph is enabled. Do not merge it based on earlier snapshots. After it is merged, verify that `main` retains `pnpm install --frozen-lockfile` and rerun clean workspace validation.

## Merge policy

Only merge non-draft PRs after reviewing their changes, confirming the head has not moved, and verifying that every required check has passed against the current head/base. Never weaken or bypass a security gate to obtain a green result.
