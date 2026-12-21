# IAM-008 — Secret and credential management

**Status:** In progress — metadata and access-policy foundation only.

## Implemented foundation

- Canonical secret-store references; inline secret values and credentials are rejected.
- Explicit secret class, owner service, tenant/platform scope and consumer allowlist.
- Immutable metadata with lifecycle state, version and rotation timestamps.
- Bounded rotation interval and deterministic access-policy evaluation.
- Denial for inactive, unapproved-consumer, wrong-tenant and rotation-due references.
- Focused unit tests for metadata safety and access boundaries.

## Remaining acceptance work

- Integrate an approved external secret manager (for example, cloud KMS/secret vault) through a provider-neutral adapter.
- Workload identity and short-lived secret retrieval; no secret values in browser clients.
- Automated rotation, dual-key overlap, revocation propagation and rollback.
- Encryption-key lifecycle, envelope encryption and key hierarchy.
- MAC governance for secret metadata, approval, ownership and rotation policy; never expose values in MAC.
- Audit every metadata change and secret access without logging secret values.
- MAD visibility for stale/expiring credentials, failed rotation and access anomalies.
- CI secret scanning, deployment injection, backup/recovery and live provider acceptance.
- Tenant-isolation and replica-set integration tests for credential ownership and rotation workflows.

This policy is metadata-only: it does not connect to a vault, resolve a reference, return a secret value or authorize network access. IAM-008 remains partial until the full provider-backed lifecycle is operational and verified.
