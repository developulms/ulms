# IAM-005 — Privileged access management

**Status:** In progress — policy foundation only.

## Existing foundations

ULMS already has trusted platform-administrator identity checks, signed OIDC MFA step-up evaluation, bounded grant-inventory reads, active-grant checks and transactionally appended integrity-hashed audit evidence for privileged inventory/hosting access.

## Newly implemented policy foundation

- Approved privileged permission registry for grant management, security, secrets, integrations, environment, backup restore and hosting.
- Immutable grant descriptors with explicit platform or tenant scope.
- Independent approver requirement; self-approval is rejected.
- Required justification and stable request correlation.
- Canonical approval/activation/expiry timestamps and a maximum four-hour grant window.
- Deterministic access evaluation bound to principal, permission, scope, validity and a trusted signed step-up decision.
- Focused tests for approval separation, scope isolation, expiry boundaries, malformed grants and step-up denial.

## Remaining acceptance work

- Durable request/approval/revocation lifecycle with transactional MongoDB repositories and migrations.
- Approval quorum and dual-control policies for critical actions.
- Grant issuance/revocation APIs and MAC administration UI.
- Immediate revocation propagation, session/token binding and emergency break-glass workflow.
- Policy versioning, delegation boundaries, time-window controls and privileged session recording.
- Append-only audit integration for request, approval, activation, use, renewal, expiry and revocation.
- MAD exposure of active grants, anomalous access and expiry/revocation health.
- Real replica-set concurrency, rollback, tenant-isolation and end-to-end privileged-operation acceptance.

This policy does not persist grants, issue credentials, approve requests or perform privileged operations. IAM-005 remains partial until the full lifecycle is integrated and verified.
