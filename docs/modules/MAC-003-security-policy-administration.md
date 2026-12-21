# MAC-003 — Security Policy Administration

**Programme status:** Planned until runtime API, workspace routing, replica-set acceptance and operational policy enforcement are verified.  
**Delivery increment:** independent approval and exact-payload application API foundation.

## Purpose

Provide privileged platform administrators with a governed control plane for tenant authorization-policy changes. The workflow must not expose tenant-facing policy mutation routes or allow a single administrator to request, approve and apply the same change.

## Existing frontend contract

`apps/web/src/MacAuthorizationPolicyConsole.tsx` already defines these endpoints:

- `POST /platform/mac/authorization-policies/approvals` — request approval for a normalized policy payload.
- `POST /platform/mac/authorization-policies/approvals/{approvalId}/decision` — record an independent `APPROVED` or `REJECTED` decision.
- `POST /platform/mac/authorization-policies/apply` — apply the exact approved payload.

The existing console requires a verified platform-admin OIDC session, recent MFA, separate grants, and an independent approver.

## API foundation added in this increment

- `PlatformAuthorizationPolicyController` is mounted under `/platform/mac/authorization-policies` and is explicitly exempt from tenant-context middleware because it is a platform control-plane API.
- `PlatformAuthorizationPolicyService` derives actor identity from the trusted authenticated principal; validates exact allowlisted policy fields; requires recent signed MFA; requires `platform.policy.manage` to request/apply and `platform.action.approve` to decide.
- Approval requests expire after 15 minutes and store a SHA-256 digest of the normalized, exact policy payload plus the policy version observed when the request was made.
- Application uses an expected-version precondition and rejects stale approvals instead of overwriting a policy changed after the request.
- The requester cannot approve their own request. The applying administrator must differ from the approver.
- Application verifies the approved payload digest, writes a versioned tenant-scoped policy, consumes the approval exactly once, and appends the audit event in the same MongoDB replica-set transaction.
- Audit events use the versioned metadata-only envelope policy and do not include the full policy body.
- Migration `0053` defines strict validators and tenant/policy uniqueness, approval identity and queue indexes. It fails closed if the prerequisite strict platform grant and audit collections are unavailable or existing validators drift.

## Security and data boundaries

- Tenant identity is a validated field in the approved policy payload; the authenticated actor identity is never accepted from the request body.
- No wildcard tenant scope, arbitrary MongoDB query fragments, unbounded fields, or additional policy properties are accepted.
- The payload digest binds approval to all policy fields, including tenant, action, resource, effect, status and validity interval.
- Approval and application are expiry-bound and single-use.
- Denied decisions and successful operations are audited transactionally.
- The policy record stores a monotonically incremented version, creator/updater identity and timestamps.
- No policy contents or secrets are copied into audit metadata.

## Remaining acceptance work

1. Register migration `0053` after the timetable migration `0052` when the ACA-008 integration branch is merged; verify migration ordering and replay behavior.
2. Add replica-set HTTP integration tests for independent requester/approver/executor identities, denied grants, stale MFA, expiry, replay, hash mismatch and transaction rollback.
3. Connect the module catalogue's `MAC-003` entry directly to the existing Authorization Policy workspace, not the generic Demo Data console.
4. Add policy listing/history, version diff, approval queue visibility, cancellation/expiry handling and conflict-safe concurrent updates.
5. Connect policy records to the runtime authorization evaluator and prove that published policy changes affect only their intended tenant/resource scope.
6. Add signed or externally anchored tamper evidence; the current envelope SHA-256 digest is an integrity check, not protection against a privileged database writer.
7. Add platform-level durable outbox delivery for policy-changed events; the tenant outbox writer intentionally requires tenant context and is not reused for platform-global control-plane actions.
8. Complete WCAG 2.2 keyboard/screen-reader review, responsive browser E2E, audit export verification and operational alerting.

**Acceptance rule:** this increment is an API foundation only. MAC-003 remains Planned until the migration is registered, all runtime authorization and audit integration tests pass, policy enforcement is connected, and the complete frontend and operational acceptance gates are satisfied.
