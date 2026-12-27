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