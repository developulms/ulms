# PLT-002 — Tenant lifecycle transition API

## Delivery increment

The tenant lifecycle policy is exposed through the privileged MAC route:

- `PUT /platform/mac/tenants/:slug/lifecycle`
- Actions: `activate`, `suspend`, `reactivate`, `archive`
- Input: action, canonical `expectedUpdatedAt`, and an optional reason (required for suspension and archival).

## Security and integrity

- Platform-wide route is explicitly excluded from tenant request context; it does not trust a caller-selected tenant context.
- Actor identity is taken from the authenticated principal.
- Requires signed, recent platform-admin MFA step-up and an active `platform.tenant.manage` grant.
- Uses the existing tenant registry and its current status/updatedAt fields; no duplicate lifecycle store is introduced.
- Optimistic concurrency checks both the observed timestamp and status in the update predicate.
- Tenant status mutation and integrity-hashed platform audit event commit in one MongoDB transaction.
- Invalid, stale, terminal, or unauthorized transitions fail closed.

## Remaining acceptance

- Provision the `platform.tenant.manage` grant through the governed platform grant lifecycle.
- Add replica-set HTTP acceptance tests for authorized/denied access, stale timestamps, audit rollback and cross-tenant independence.
- Add MAC workspace controls and browser E2E coverage.
- Confirm migration and production MongoDB role permissions in deployment acceptance.
