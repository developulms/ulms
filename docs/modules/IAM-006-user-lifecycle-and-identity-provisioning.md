# IAM-006 — User lifecycle and identity provisioning

## Implemented foundation

`services/api/src/authentication/user-lifecycle-policy.ts` defines a deterministic tenant-bound lifecycle state machine:

- Creates invited records with bounded seven-day invitation expiry and monotonic version 1.
- Allows invitation acceptance only by the invited subject and only before expiry; invitation-token proof must be verified by the calling identity service.
- Supports active → suspended → active and active/invited/suspended → deactivated transitions.
- Makes deactivation terminal in this policy; re-provisioning must use a new governed identity/link flow.
- Requires meaningful reasons for administrative suspension/reactivation/deactivation and uses expected-version checks to reject stale concurrent transitions.
- Emits immutable transition metadata for attribution and later transactional audit persistence.

Focused tests cover invitation TTL, subject-only acceptance, expiry, allowed transitions, terminal deactivation, required reasons and stale-version rejection.

## Required before production acceptance

1. Implement invitation token issuance, hashing, one-time consumption, expiry and delivery through an approved communication provider.
2. Integrate trusted OIDC subject linking and tenant membership repositories; do not let callers self-assert tenant membership.
3. Enforce actor authorization (RBAC/ABAC), tenant context and privileged approval for sensitive transitions.
4. Persist lifecycle state and immutable audit/outbox events atomically on MongoDB replica sets.
5. Implement bulk provisioning, suspension propagation, session/token revocation, data-retention and legal-hold behavior.
6. Build MAC/MAD administration, user self-service activation and responsive workspace journeys.
7. Add replica-set HTTP integration tests for concurrent invitations, token replay, cross-tenant access, deactivation and downstream revocation.

**Status: In progress, not complete.** This policy is not a user-provisioning endpoint, does not send invitations and does not itself persist or audit transitions.
