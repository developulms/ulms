# ULMS parallel engineering — live merge evidence (2026-12-29)

This is a point-in-time evidence log for the 91-module programme across 16 workstreams. It records merged increments and verification boundaries; it does not mark any module accepted.

## Primary repository: developulms/ulms

Inspected main commit: `b4373d09f18b1eead67a5aa756b3d4b2d7367a49`.

Merged changes:
- [PR #1330 — MAC configuration snapshot hardening](https://github.com/developulms/ulms/pull/1330), merge commit `3a9c5c1928f4a364321f0e28c6e8409c4eeffcba`.
- [PR #1328 — financial-award evidence boundary hardening](https://github.com/developulms/ulms/pull/1328), merge commit `3fda64773b39b270fc0f30a5fd3a6bbc05186592`.
- [PR #1327 — LRN-007 attendance identifier and revision-boundary hardening](https://github.com/developulms/ulms/pull/1327), merge commit `ecd544397e1b41b6e3c66b02390ab3a81d944a2b`.
- [PR #1326 — LIB-001 catalogue subject/schema alignment](https://github.com/developulms/ulms/pull/1326), merge commit `0e2fae3c7e978d43c129e9a11f7eddcf7fde8679`.
- [PR #1325 — FIN-006 persisted refund idempotency-key validation](https://github.com/developulms/ulms/pull/1325), merge commit `1ef761a2b9eb7167db3d7035425b3e6a95527a0b`.

The inspected mainline commit has successful push workflows for ULMS CI, API container image, CodeQL and repository governance.

## Companion repository: helloinnovators4/ulms

Inspected main commit: `fc4eee1759b0dd9ba0c6d4efecd5a39275b4ee69`.

Merged companion-native changes:
- [PR #461 — MAC platform configuration registry/persistence policy](https://github.com/helloinnovators4/ulms/pull/461), merge commit `80c429149a3737be9bf08341a4fccfaf08dd0d24`.
- [PR #457 — revoked-Proxy rejection across finance evidence policies](https://github.com/helloinnovators4/ulms/pull/457), merge commit `0b0a8a42dbdc466596d6d8b495c9b533b293a414`.
- [PR #456 — ACA-007 revoked progression evidence protection](https://github.com/helloinnovators4/ulms/pull/456), merge commit `0cec3e4ac2bbfdc14fe339a7043aecb4f9afedcc`.
- [PR #454 — FIN-006 refund transition evidence validation](https://github.com/helloinnovators4/ulms/pull/454), merge commit `fc4eee1759b0dd9ba0c6d4efecd5a39275b4ee69`.
- [PR #459 — FIN-006 persisted refund idempotency-key validation](https://github.com/helloinnovators4/ulms/pull/459), merge commit `93cdd7b6447f7c7fb14df7fe68976b4d729a3c91`.
- [PR #466 — OFF-002 sparse/accessor-backed array regression coverage](https://github.com/helloinnovators4/ulms/pull/466), merge commit `e6cc867cf52aa813b7e45bdc13fe0fd0475e8348`.

Each listed companion PR had successful exact-head required checks recorded before merge. This is not a claim that post-merge workflows were all rerun successfully.

## Programme status and remaining acceptance

The canonical catalogue remains 91 unique modules across 16 workstreams, all 91 In Progress, 0 Planned and 0 fully verified/accepted. In Progress means active or partial delivery, not completion.

These changes are scoped hardening increments. Remaining acceptance includes complete authenticated service/API/UI lifecycles, immutable tenant isolation, MongoDB replica-set transaction tests, transaction-coupled audit/outbox, idempotency and recovery, browser accessibility/offline behavior, operational telemetry and live deployment evidence. Specific open areas include transactional refund/ledger lifecycle, full library circulation, attendance workflows, progression approvals, encrypted authenticated offline synchronization, MAC authenticated control-plane APIs/UI and companion-native attendance lifecycle parity.

Do not advance module status based on an isolated policy merge or green unit/CI workflow. Record exact-head evidence and complete all applicable acceptance gates first.
