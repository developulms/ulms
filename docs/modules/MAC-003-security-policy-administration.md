# MAC-003 — Security policy administration

**Module ID:** MAC-003  
**Workstream:** Master Admin Console  
**Dependencies:** IAM-003 (RBAC), IAM-004 (ABAC), IAM-005 (privileged access management)  
**Catalogue status:** In progress — privileged, version-bound policy-change authorization foundation implemented; durable policy registry, execution and MAC workspace remain outstanding.

## Purpose

Allow authorized platform administrators to create, update and retire platform-wide or tenant-scoped security policies through a controlled workflow. Security changes must be reviewed, version-bound, time-limited, attributable and safe against stale approval or payload substitution.

## Implemented foundation

- `services/api/src/mac/security-policy-administration-policy.ts` creates immutable authorization envelopes for RBAC, ABAC, MFA, session, tenant-isolation and API-access policy changes.
- Requires a platform-scoped policy-management grant and fresh phishing-resistant MFA for the requester.
- Requires independent approver(s) with separate platform grants, permission and fresh phishing-resistant MFA.
- Weakening security changes require two distinct approvers; requester cannot approve their own change.
- Approval is bound to the exact policy ID/type, target scope, action, expected version, revision, impact and SHA-256 digest of the proposed policy payload.
- Create/update/retire version semantics are enforced; commands expire within 15 minutes.
- The execution guard rechecks command expiry, trusted tenant scope, current policy version and previous digest immediately before execution.
- Raw policy documents are not accepted by this pure policy; the caller supplies a canonical digest and must resolve content from trusted repositories.
- Regression tests cover privileged scope, fresh MFA, approval separation, digest binding, version semantics, weakening approvals, expiry and stale-policy rejection.

## Explicitly outstanding

This is an authorization/command-envelope policy only. It does not provide:
- trusted IAM-003/RBAC role resolution, IAM-004 ABAC evaluation or IAM-005 signed grant/session/MFA evidence verification;
- policy schema registry, immutable policy storage, revision indexes, durable idempotency or approval persistence;
- authenticated MAC APIs, policy simulation/diff, staged rollout, rollback or enforcement propagation to API/worker/tenant boundaries;
- transactional command + policy revision + approval + audit + outbox writes;
- emergency break-glass workflow, quorum configuration, dual control for high-risk policy categories beyond the two-approver weakening rule;
- policy administration UI, diff/review workspace, tenant policy inheritance visualization or accessibility tests;
- replica-set integration tests for concurrent updates, approval replay, stale versions, rollback and event delivery.

## Core invariants

1. Platform security policy changes require trusted platform-scoped IAM authority; client-supplied roles or scopes are never accepted.
2. Requester and approver(s) are distinct principals with separate grants and fresh phishing-resistant MFA.
3. Approvals bind the exact canonical policy payload digest, target, type, action, revision and expected version.
4. Weakening policy changes require two independent approvals.
5. Every command has a reason, durable idempotency and a maximum 15-minute lifetime.
6. Execution rechecks the current policy version and prior digest to prevent stale approval and time-of-check/time-of-use substitution.
7. Policy execution must atomically persist revision, approvals, audit and outbox before propagation.
8. This policy authorizes a command envelope; it does not itself enforce the policy across ULMS services.

## Required next delivery

Implement IAM-backed policy APIs, versioned MongoDB policy registry and approval collections, unique idempotency constraints, transactional revision/approval/audit/outbox writes, policy diff/simulation and rollback, propagation workers, MAC review/admin workspace, tenant policy inheritance, replica-set and browser/accessibility acceptance.
