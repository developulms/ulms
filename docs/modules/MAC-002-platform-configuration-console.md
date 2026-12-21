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
