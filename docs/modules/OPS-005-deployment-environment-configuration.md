# OPS-005 — Deployment and environment configuration

## Scope

OPS-005 governs the release-policy boundary for environment configuration and deployment promotion. It complements PLT-003 (versioned configuration registry), IAM-005 (privileged approvals), IAM-008 (secret references), MAC-002 (platform configuration console), and the Vercel integration.

## Implemented foundation

The metadata-only deployment policy evaluator:

- validates a bounded deployment plan, version, environment, project, immutable artifact SHA-256 and configuration revision;
- requires independent author, approver and deployer identities and recent approval;
- rejects duplicate/invalid environment-variable names and plaintext values for secret-like keys;
- accepts secret references only, never secret material;
- requires the same artifact digest to be verified in Development before Preview and in Preview before Production;
- requires a rollback artifact and disabled demo data for Production;
- returns a bounded decision without exposing environment values or deploying anything.

Focused tests cover approval separation, stale approvals, secret leakage, duplicate variables, promotion order, artifact mismatch, rollback and production demo-data guards.

## Production acceptance still outstanding

This is not a deployment service and does not change Vercel. Complete acceptance requires:

1. MAC-managed, tenant/platform-scoped versioned configuration persistence and explicit permission checks.
2. Vault-backed secret resolution using workload identity; no secret values in logs, PRs or browser payloads.
3. Vercel Development/Preview/Production adapter with idempotent writes, least-privilege credentials and provider response verification.
4. Approval and execution persisted atomically with audit and transactional outbox events.
5. Drift detection, deployment health verification, rollback orchestration and safe retry semantics.
6. Tenant/environment boundary tests, replica-set HTTP tests, provider sandbox tests, browser/MAC acceptance, accessibility and operational monitoring.
7. Demonstrated protection against production demo-data seeding and cross-tenant configuration access.

Do not mark OPS-005 complete based on this policy foundation.
