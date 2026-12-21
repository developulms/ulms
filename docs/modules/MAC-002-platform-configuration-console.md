# MAC-002 — Platform configuration console

## Implemented foundation

The API now has a metadata-only platform configuration revision policy in `services/api/src/platform-admin/platform-configuration-policy.ts`:

- Namespaced configuration sets and immutable, monotonically numbered revision metadata.
- Explicit platform or tenant scope, target Vercel environment, explicit Vercel team reference and project reference.
- Strict uppercase configuration-key validation and duplicate-key rejection.
- Public values are bounded primitive values only. Secret-like keys cannot carry raw public values.
- Sensitive configuration is represented only by an IAM-008-style `secret://` reference; raw secret values are rejected and never returned in the deployment intent.
- Production publication requires an independent approver, approval timestamp and reason; non-production preview/development revisions remain attributable and versioned.
- A bounded sync intent records project, environment, revision, scope, keys and secret-reference presence. It does not call Vercel.

Focused tests cover revision metadata, safe Vercel intent, secret-reference-only configuration, production two-person approval, duplicate keys, invalid names, scope and value bounds.

## Required before production acceptance

1. Build the MAC multi-card configuration workspace for platform and tenant-scoped settings, revision history, diff, approvals and sync status.
2. Add a transactional MongoDB revision store with optimistic concurrency, append-only audit events and approval workflow.
3. Implement a Vercel provider adapter using least-privilege team/project/environment tokens resolved through IAM-008 secret references.
4. Add automatic idempotent sync, drift detection, provider API rate-limit handling, retry/backoff and reconciliation.
5. Never read or log secret values; only pass references to a trusted secret resolver at deployment time.
6. Add signed sync receipts, post-deploy health verification, rollback policy and MAD operational visibility.
7. Verify dev/preview/production separation, tenant isolation, cross-project denial, approval replay protection and replica-set acceptance.

**Status: In progress, not complete.** This policy is not a MAC UI, MongoDB revision store, Vercel API integration or successful deployment sync. The user's desired automatic MAC-to-Vercel environment sync remains an explicit acceptance requirement.


## Vercel integration research constraints

Vercel documents project-scoped environment-variable APIs under `/v10/projects/{idOrName}/env`, with explicit team context available through `teamId`. Its current UI model distinguishes readable Config values from write-only Secret values; Secret values are encrypted at rest and cannot be read back after saving. Default environments are Development, Preview and Production; Custom Environments and branch-specific Preview values require additional target metadata. Environment-variable changes apply to new deployments, so a sync must record and verify the resulting deployment rather than assume existing deployments changed.

**Adapter consequences:**
- Always bind a Vercel team and project explicitly; never rely on the account's default team.
- Resolve an IAM-008 secret reference only inside the trusted sync worker, send the value to Vercel, then discard it. Never return, persist or log the resolved secret.
- Reconcile Secret variables by provider metadata (variable ID, key, target, type and sync version), not by attempting to read their values.
- Use idempotent upsert semantics, bounded retries/rate-limit handling and provider receipts.
- Track redeploy and health verification because existing deployments retain their prior environment values.
- Add Custom Environment and branch-specific Preview support as explicit versioned targets, not implicit string aliases.

Official references: https://vercel.com/docs/rest-api/projects/create-one-or-more-environment-variables ; https://vercel.com/docs/environment-variables ; https://vercel.com/docs/environment-variables/sensitive-environment-variables ; https://vercel.com/docs/deployments/environments.
