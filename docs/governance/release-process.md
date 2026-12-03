# Release and branch governance

## Branch model
- `main` is the protected integration/release branch.
- Use short-lived feature branches for implementation.
- Substantive changes enter main through pull requests.
- Avoid direct pushes to main after branch protection is enabled.

## Required main-branch protections
Configure these in GitHub repository settings:
- Require a pull request before merging.
- Require at least one approval when additional reviewers are available; do not use self-approval as a substitute.
- Dismiss stale approvals when new commits materially change the reviewed code.
- Require all relevant status checks: repository governance, workspace CI, CodeQL and dependency review (for pull requests).
- Require branches to be up to date before merging where practical.
- Require conversation resolution.
- Block force pushes and branch deletion.
- Restrict bypass permissions to explicitly authorized maintainers.
- Enable automatic security/dependency update alerts.

## Merge policy
Merge only open, non-draft, mergeable pull requests after required checks pass and required reviews are satisfied. Do not merge when checks are missing, pending, failing or skipped unexpectedly. Prefer squash merging for focused feature branches unless repository policy chooses another strategy.

## Release readiness
A release requires a reviewed change log, versioning decision, migration/rollback plan, security review, tested build, documented deployment configuration and recovery plan. A successful CI build alone does not establish production readiness.

## Configuration status
The policy is documented. The GitHub integration currently cannot read the branch-protection endpoint for this repository, and no verified protection configuration is recorded here. A repository owner must confirm the settings in GitHub before treating `main` as protected.
