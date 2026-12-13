# MAC demo-data inventory API — Phase 178

## Delivered

- Added `GET /platform/mac/demo-data` for the MAC demo-data inventory.
- Reads platform-owned dataset manifests from MongoDB and returns metadata only: dataset ID, name, TEST/SANDBOX environment, enabled/hidden flags and record count.
- MongoDB computes the record count; fixture payloads are not returned by the inventory endpoint.
- Requires a trusted authenticated platform principal, fresh signed OIDC MFA step-up and an active `platform.demo_data.manage` grant.
- Audits both successful and denied inventory decisions in the same MongoDB transaction, including an integrity hash.
- Sends `Cache-Control: no-store, private` and `Pragma: no-cache`.
- Caps inventory review at 500 manifests and rejects malformed metadata rather than silently displaying incomplete inventory.
- Added a replica-set HTTP integration test covering authorized inventory, metadata-only response, cache headers, denied access and audit evidence.

- Added migration `0034` to create or harden the platform dataset catalogue with strict synthetic-record validation and unique/inventory indexes; registered it in the canonical migration sequence.

## Remaining MAC lifecycle work

This phase implements inventory read only. It does not claim that create, approve, enable, disable, hide, unhide or remove APIs exist. Those controls remain unavailable until each operation has its own server-side approval lifecycle, independent approver enforcement, transactional audit/outbox evidence, production-environment denial and integration tests.

## Acceptance

- CI must pass exact-head API typecheck, build and test suite.
- CodeQL, dependency review and repository governance must pass.
- Verify the integration test against a three-member MongoDB replica set.
