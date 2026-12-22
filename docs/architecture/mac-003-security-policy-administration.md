# MAC-003 — Security policy administration

## Scope

This increment provides a pure policy for authorizing security-policy changes through version-bound privileged commands. It complements MAC-001 tenant administration and the IAM role, attribute and privileged-access foundations.

## Command contract

A command identifies a policy, policy category, target scope, operation, expected version, next revision, previous digest, proposed canonical payload digest, impact, reason, idempotency key and short expiry. The policy payload itself is not accepted; the service computes and resolves the canonical digest from trusted content.

## Authorization and approval

- Requester must have trusted platform scope, `security.policy.manage`, a platform grant/session and fresh phishing-resistant MFA.
- Approver(s) must have trusted platform scope, `security.policy.approve`, independent grants/sessions and fresh phishing-resistant MFA.
- Requester cannot approve their own change.
- Restrictive/neutral changes require one independent approval; weakening changes require two distinct approvers.
- Approvals bind exact policy ID/type, target scope, operation, version/revision, impact and payload digest.
- Commands expire within 15 minutes; MFA must be fresh within five minutes of each action.

## Execution guard

Immediately before execution, recheck command expiry, target tenant context, current policy version and previous digest. Create commands require the policy not to exist; update/retire commands require the exact active version that was reviewed.

## Not implemented

No IAM grant/session/MFA cryptographic verification, policy registry, durable approval/idempotency persistence, API, simulation/diff, staged rollout, rollback, enforcement propagation, transactional audit/outbox, MAC UI, or replica-set/browser acceptance is delivered. The policy authorizes a command envelope; it does not itself enforce the policy.
