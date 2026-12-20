# MAC-005 — Demo-data lifecycle management

## Scope and safety boundary

MAC-005 governs synthetic demonstration datasets from the Master Admin Console. Demo datasets are platform-owned and may be consumed only in isolated TEST or SANDBOX environments. Production seeding is prohibited. Dataset records must be explicitly marked synthetic; manifest validation rejects unsupported entities, unsafe attributes, personal-data-like values, malformed identifiers, oversized payloads, and duplicate fixture identifiers.

## Existing implementation evidence

The repository already contains a meaningful API foundation:

- `GET /platform/mac/demo-data` returns bounded dataset metadata only. It requires a verified platform administrator, recent signed MFA step-up, an active `platform.demo_data.manage` grant, and transactional audit evidence.
- `GET /platform/mac/demo-data/fixtures/standard` returns an in-memory synthetic TEST fixture template. It does not persist or activate a dataset.
- `/platform/mac/demo-data/approvals` provides a second-person approval queue and request/status/decision/execute endpoints. Supported operations are create, enable, disable, hide, unhide, and remove. The requester cannot approve their own request; approval is time-bounded and single-use; execution is restricted to a different administrator from the approver.
- New datasets are created disabled and restricted to TEST or SANDBOX.
- Tenant fixture consumption checks that the dataset is enabled, visible, in a permitted non-production environment, valid against the synthetic manifest rules, and authorized for the current trusted tenant context. Consumption decisions are written to the transactional outbox.
- Platform inventory and template reads write integrity-hashed audit records and fail closed if audit evidence cannot be committed.

## Remaining acceptance work

1. Deliver the responsive MAC workspace for inventory, fixture preview, operation requests, approval status, independent decisions, and execution outcomes. Never expose record payloads in the inventory list.
2. Exercise create/enable/disable/hide/unhide/remove against a real MongoDB replica set, including concurrent decisions, expired approvals, replay attempts, approver/requester separation, transaction rollback, and audit/outbox atomicity.
3. Verify tenant isolation and production-environment denial with HTTP-level integration tests; demonstrate that hidden or disabled datasets cannot be consumed.
4. Verify that removal is complete and bounded, that failed operations leave no partially mutated dataset, and that retries are idempotent or safely rejected.
5. Connect MAC controls to MAD operational visibility without leaking synthetic record contents or privileged audit details.
6. Update the module catalogue and frontend coverage register only as each acceptance gate is actually verified.

## Non-negotiable controls

- No production demo-data seeding or consumption.
- No real personal, financial, health, credential, or other sensitive data in synthetic manifests.
- No direct mutation path bypassing independent approval and privileged MFA.
- No self-approval; no replay or reuse of an approval decision.
- No successful lifecycle mutation when audit/transaction evidence is unavailable.
- Tenant-scoped consumption must use trusted server-derived tenant context, never a caller-supplied tenant identifier.

## Status

**In progress — API lifecycle foundation exists; frontend and full replica-set/end-to-end acceptance remain open.** This document records the current implementation boundary and does not claim module completion.
