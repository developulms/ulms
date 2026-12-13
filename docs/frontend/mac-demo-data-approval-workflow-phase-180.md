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

## Explicit non-delivery boundary

An approval decision is not an execution. Dataset creation, enable/disable, hide/unhide and removal endpoints are still outstanding. The console must not present any of those operations as completed until their server-side execution endpoint consumes a valid, unexpired, independently approved record exactly once and commits the dataset state transition plus audit/outbox evidence atomically.

## Verification

This phase includes focused service tests and a real MongoDB replica-set HTTP test covering request creation, metadata-only queue visibility, requester self-approval rejection, independent approval, requester-only status reads, expiry, persisted decision identity, absence of premature dataset creation and audit integrity. Approval request and decision responses are also explicitly no-store. Exact-head workspace typecheck, production build, full tests, CodeQL, dependency review and governance must pass before merge.

## Catalogue accounting

This is partial delivery within MAC-005. It does not mark MAC-005 complete and does not change the canonical 91-module totals.
