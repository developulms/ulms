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


# MAC-002 — Platform configuration console

## Implemented increment

Adds immutable policy contracts for platform configuration changes, independent approval evidence and idempotent Vercel synchronization intents. Changes are versioned, scoped to Development, Preview or Production, and require explicit set/delete semantics. Sensitive environment-variable names can carry only secret references; raw secret values are rejected. Approval requires a different requester and approver plus authorization and audit references.

## Security and operations boundaries

The policy does not authenticate platform operators, enforce IAM-005/MFA, prove that referenced grants/audit records exist, resolve secret references, write Vercel environment variables or trigger deployments. The MAC service must load secrets from an approved secret manager at execution time and never persist or log resolved values. Production changes require environment-specific privileged approval, transactional audit/outbox and deployment verification/rollback.

## Acceptance still outstanding

- MAC multi-card/tab configuration workspace with environment diff, history, approvals and sync status.
- IAM-005 platform-operator authorization, recent MFA, least privilege and independent approval workflow.
- Tenant/platform configuration schema, versioned MongoDB persistence, concurrency controls and transactional audit/outbox.
- Secret-provider adapters, secret rotation and redaction in logs/telemetry.
- Vercel Development/Preview/Production sync adapter, retry/idempotency, deployment status polling and rollback.
- Drift detection, change impact analysis, policy validation and MAD operational visibility.
- Authenticated API, secret-leak, approval segregation, failure/retry and deployment acceptance.

MAC-002 remains **In progress**, not complete. This increment validates metadata and sync intent only; it does not change live configuration or deploy.


## Secret-reference hardening — 27 December 2026

The policy now classifies access-key, credential, signing-key and encryption-key variable names as sensitive in addition to secret/token/password/private/API-key/database/connection-string names. Secret references reject empty path segments and literal `.` or `..` path segments, preventing ambiguous traversal-like references from entering the approved change record. Tests cover AWS access-key classification and malformed/traversal secret paths.

This remains metadata validation only. The secret resolver must still enforce provider namespace authorization, canonical path normalization, secret version access, rotation/revocation, least-privilege reads and redaction at execution time.


### Policy snapshot hardening — 27 December 2026

Configuration policy snapshots now reject oversized records and non-string environment-variable keys before regex validation, avoiding untrusted object coercion. Tests assert hostile key coercion is not invoked and oversized records fail closed.