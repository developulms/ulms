# COM-001 Announcement API Lifecycle

## Scope delivered in this change

The API exposes tenant-scoped announcement listing, draft creation and explicit publication/withdrawal transitions.

| Operation | Route | Permission |
|---|---|---|
| List tenant announcements | `GET /announcements?status=DRAFT&limit=25&offset=0` | `communications.announcement.manage` |\n| Create draft or scheduled record | `POST /announcements` | `communications.announcement.manage` |
| Publish draft/scheduled record | `POST /announcements/:id/publish` | `communications.announcement.publish` |
| Withdraw published record | `POST /announcements/:id/withdraw` | `communications.announcement.publish` |

The active tenant and actor are taken from the trusted tenant context. The list operation uses the tenant-scoped repository, supports a validated lifecycle filter, and bounds page size (1–50) and offset (0–10,000). The tenant-scoped MongoDB repository adds the tenant predicate to reads and writes; clients cannot choose the owning tenant. Audience scopes are constrained to the active tenant. Public visibility is limited to tenant-wide scope.

Each create and lifecycle transition is persisted with a transactional outbox event in the same MongoDB transaction. Version checks provide optimistic concurrency for publish and withdraw.

## Validation coverage added

- Service tests cover draft creation, audience validation, scheduling input, state transitions, stale versions, tenant boundaries and transactional outbox usage.
- Migration tests cover registry ordering, strict collection validation, required indexes, outbox prerequisite and fail-closed schema drift.
- Replica-set HTTP integration tests cover route permissions, tenant ownership, cross-tenant audience rejection, publish/withdraw lifecycle and outbox event persistence.

The replica-set HTTP test is skipped unless `MONGODB_REPLICA_SET_TEST_URI` is configured. No passing build, typecheck, unit-test or integration-test result is claimed by this documentation change.

## Remaining operational work

1. Implement scheduled publication as a durable worker with atomic due-item leasing, bounded retries, lease expiry recovery and idempotent outbox emission.
2. Resolve audience membership for ROLE, COHORT and USER scopes and implement recipient fan-out/delivery through the notification subsystem.
3. Provision and document the announcement permissions through the tenant authorization/grant lifecycle.
4. Run API build, typecheck, service/migration tests and replica-set HTTP integration tests; fix all failures before marking the module complete.
5. Add frontend announcement workspace wiring to the API contract and verify accessibility, loading, error and optimistic-concurrency states.

## Status

API lifecycle and persistence implementation is in a draft pull request. The module is not production-complete until the remaining worker, fan-out, authorization provisioning and verification work is finished.
