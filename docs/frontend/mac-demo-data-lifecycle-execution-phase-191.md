# MAC demo-data lifecycle execution — Phase 191

## Delivered vertical slice

The two-person approval flow now has a protected execution step. A separate administrator must first approve the request; an administrator other than the approver then executes the approved operation with a fresh platform-admin MFA step-up and the active `platform.demo_data.manage` grant.

Supported lifecycle operations are create, enable, disable, hide, unhide and remove. Execution and the approval state transition occur in one MongoDB transaction with an integrity-hashed platform audit event. Replays, expired approvals, stale state transitions, and execution by the approver fail closed.

New datasets are created in TEST or SANDBOX, disabled by default, visible by default, and contain only the validated synthetic fixture manifest. The inventory exposes metadata only.

## Frontend integration

The MAC demo-data console exposes an execution action only for an approval in APPROVED state. It validates the response, updates the request state, and refreshes the inventory. It does not claim success until the API returns EXECUTED.

## Validation

The replica-set HTTP integration test exercises request, independent approval, execution, stored dataset state, final approval state and audit evidence. CI must pass on the exact PR head before merge.

## Scope

This completes the protected lifecycle execution slice for MAC synthetic demo datasets. It does not mean all ULMS modules or all platform administration workflows are complete.
