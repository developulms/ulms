# OPS-004 — Backup and restore operations

## Implemented foundation

`services/api/src/operations/backup-restore-policy.ts` defines a deterministic metadata and restore-eligibility policy:

- Validates tenant/platform scope, canonical timestamps, backup ID, source cluster and storage-provider identifiers.
- Requires a SHA-256 integrity checksum, immutable backup marker and versioned secret-store reference for an encryption key; no raw key material or storage credentials are accepted.
- Bounds retention from 1 to 3,650 days and verifies creation, verification and expiry chronology.
- Evaluates restore eligibility only for verified, immutable, non-expired backups and exact tenant/platform scope.
- Requires separate operator and approver identities, a meaningful reason, bounded RPO, a restore point within the backup retention window and a valid maintenance window.
- Returns a bounded decision object suitable for a later audited workflow; it does not fetch, decrypt or restore data.

Focused tests cover manifest validation, checksum and secret-reference rejection, expiry, unverified backups, two-person approval, cross-tenant isolation, RPO and maintenance-window rules.

## Required before production acceptance

1. Integrate approved backup storage providers, immutable retention/object lock and encrypted transfer/storage.
2. Resolve encryption keys through IAM-008-approved secret references and validate KMS key lifecycle/rotation/revocation.
3. Implement scheduled backups, incremental/point-in-time recovery, manifest persistence, checksum verification and retention enforcement.
4. Implement a privileged MAC restore workflow with independent approval, maintenance coordination and tenant/platform isolation.
5. Execute restore jobs with idempotent orchestration, bounded retries, audit/outbox, progress and failure recovery.
6. Run regular replica-set restore drills and record measured RPO/RTO, data integrity, application startup and tenant-isolation evidence.
7. Add disaster-recovery failover, backup monitoring, retention/legal-hold policy and documented runbooks.

**Status: In progress, not complete.** This policy is not a backup scheduler, storage adapter, KMS integration, restore executor or successful restore drill.
