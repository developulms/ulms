# COM-001 announcement workspace

## Scope

The Communications workspace is connected to the tenant-scoped announcement API. It supports listing notices, filtering by lifecycle status, creating draft or scheduled notices, publishing drafts and withdrawing published notices.

## Security and data handling

- The workspace uses the authenticated application request helper; it never sends a client-selected tenant or actor identity.
- The active tenant is passed only as an expected identity for response validation. The API derives ownership from trusted tenant context.
- Every list response is validated before rendering. Records with a different tenant ID, invalid lifecycle state, malformed timestamps, or inconsistent publication evidence are rejected.
- Publish and withdraw requests include the observed version; the API enforces optimistic concurrency and permission checks.
- Public notices are restricted to tenant-wide audience scope in the form and API.
- Empty, loading, unauthorized and unavailable states are explicit. No synthetic announcement records are rendered.

## Current UI operations

| Operation | Behavior |
|---|---|
| List | First 50 tenant announcements, newest first |
| Filter | All, draft, scheduled, published or withdrawn |
| Create | Draft or scheduled; role or tenant-wide audience |
| Publish | Draft only, using the current version |
| Withdraw | Published only, using the current version |

Scheduled notices are stored with their requested publication timestamp. The interface intentionally does not offer a manual early-publish action for scheduled items. Automatic scheduled publication and recipient delivery fan-out remain pending backend work; the workspace does not claim that a scheduled notice will be published or delivered automatically yet.

## Verification still required

- Execute frontend typecheck, build and node tests on the exact PR head.
- Execute API build/typecheck and announcement service/migration tests on the stacked API branch.
- Run authenticated replica-set HTTP acceptance with `MONGODB_REPLICA_SET_TEST_URI` configured.
- Verify tenant-switch, permission-denied and stale-version behavior in browser E2E tests.
- Complete scheduler, audience resolution, notification fan-out and tenant permission provisioning before production acceptance.
