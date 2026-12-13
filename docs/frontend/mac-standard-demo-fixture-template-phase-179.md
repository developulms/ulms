# MAC standard synthetic demo fixture template — Phase 179

## Scope

This phase implements the read-only standard fixture template contract used by `MacDemoDataConsole` at `GET /platform/mac/demo-data/fixtures/standard`.

## Security and lifecycle boundaries

- The endpoint is platform-scoped and bypasses tenant selection only through `@AllowWithoutTenant()`.
- A trusted authenticated platform administrator identity is mandatory.
- The endpoint requires the configured signed OIDC ACR, a recent authentication time, and an accepted MFA method through the shared platform-admin step-up evaluator.
- An active `platform.demo_data.manage` grant is checked inside the MongoDB transaction.
- Both successful and denied authorization decisions are transactionally recorded in the platform audit collection with an integrity hash.
- Audit persistence failure fails closed.
- The response contains only synthetic TEST fixture records with `demoOnly: true`, bounded scalar attributes and reserved `example.invalid` email data.
- A fresh template identifier is generated for each read. The endpoint does not insert a dataset, enable it, unhide it, or make it consumable.
- Responses are marked `Cache-Control: no-store, private` and `Pragma: no-cache`.

## Verification

A focused service test covers successful template retrieval, synthetic-only shape, no persistence, missing grant denial, audit failure and missing trusted identity. The branch CI must additionally pass API typecheck, workspace build, complete API tests, CodeQL, dependency review and repository governance before merge.

## Remaining MAC demo-data lifecycle work

This phase does **not** implement approval creation, independent approval decisions, dataset creation, enable/disable, hide/unhide or removal. These require server-owned approval records, approver/actor separation, expiry and replay protection, state-transition compare-and-set, environment and fixture validation, transactional audit/outbox evidence, and replica-set HTTP integration tests. The UI must continue to treat these operations as unavailable until that backend contract is implemented and verified.

## Coverage accounting

The 91-module catalogue remains the source of truth. This is a narrow API-backed slice within MAC-005, not completion of the entire demo-data lifecycle module.
