# MAC demo-data independent approval workflow — Phase 180

## Delivered in this phase

- Added migration 0035 for a strict platform-owned approval collection with unique approval IDs, bounded expiry, request/decision identities and a bounded synthetic dataset manifest for create requests.
- Added approval request API: `POST /platform/mac/demo-data/approvals`.
- Added metadata-only independent approval queue: `GET /platform/mac/demo-data/approvals`.
- Added requester-only status read: `GET /platform/mac/demo-data/approvals/:approvalId`; it never returns the stored dataset manifest.
- Added decision API: `POST /platform/mac/demo-data/approvals/:approvalId/decision`.
- Request creation requires a trusted platform administrator, signed recent MFA step-up and active `platform.demo_data.manage` grant.
- Decisions and queue reads require a separate `platform.action.approve` grant and signed recent MFA step-up.
- The requester is excluded from their own approval queue and is excluded in the server-side decision compare-and-set predicate. Expired, already-decided, missing and self-requested approvals cannot be decided.
- Approval requests expire after 24 hours. Decisions are single-use and compare-and-set within a MongoDB transaction.
- Every successful or denied request, queue read and decision writes an integrity-hashed platform audit event in the same transaction.
- Create manifests are constrained to TEST/SANDBOX, at most 500 records, explicit `demoOnly: true`, known entity types, synthetic/example labels, an allowlist of fixture attributes, bounded scalar values, reserved `.invalid` email addresses and rejection of contact-like values. Sensitive attribute names and non-synthetic display names are rejected.
- The MAC console now reads a separate approver queue, no longer presents self-approval controls, and lets the original requester refresh their own decision status. The queue response omits dataset contents.

## Approved execution delivered

- Added `POST /platform/mac/demo-data/approvals/:approvalId/execute`. Only the original requester may execute an unexpired approval after a different administrator has approved it; execution requires recent signed MFA step-up and the active `platform.demo_data.manage` grant.
- Dataset mutation and approval consumption occur in one MongoDB transaction with integrity-hashed platform audit evidence. The approval is marked `EXECUTED` exactly once; stale, expired, self-approved, already-consumed or state-incompatible requests fail closed.
- Create stores only the validated synthetic TEST/SANDBOX manifest and always initializes the dataset as disabled and hidden.
- Enable, disable, hide and unhide use compare-and-set state predicates and only target TEST/SANDBOX datasets.
- Removal is allowed only after the dataset is both disabled and hidden; both request-time and execution-time state checks enforce this requirement.
- The MAC console now exposes execution only to the original requester after the UI has verified the approval status as `APPROVED`. It refreshes inventory after execution and reports `EXECUTED` only after the server confirms the operation.
- The requester cannot execute another administrator’s request, and the approver cannot execute the request they approved through the requester-only execution endpoint.

## Remaining boundaries

This workflow does not seed or modify production data. It does not claim that demo data is automatically populated into each tenant domain; tenant-facing demo fixture consumption remains a separate integration capability. All platform demo-data operations remain restricted to synthetic TEST/SANDBOX datasets.

## Verification

This phase includes focused service tests and a real MongoDB replica-set HTTP test covering request creation, metadata-only queue visibility, requester self-approval rejection, independent approval, requester-only status reads and execution, expiry, persisted decision identity, disabled/hidden creation defaults, single-use state transitions and audit integrity. Approval request and decision responses are also explicitly no-store. Exact-head workspace typecheck, production build, full tests, CodeQL, dependency review and governance must pass before merge.

## Catalogue accounting

This is partial delivery within MAC-005. It does not mark MAC-005 complete and does not change the canonical 91-module totals.
