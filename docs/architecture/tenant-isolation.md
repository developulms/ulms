# Tenant context and isolation foundation

## Security boundary

Tenant selection is never proof of tenant membership. The trusted identity/session layer must validate the credential first and populate the request principal. Tenant context is then selected only from that principal's authorized tenant memberships. A caller-supplied `X-Tenant-ID` is an untrusted selector and is accepted only when the authenticated principal is a member.

## Implemented API foundation

- `UlmsAuthenticatedPrincipal` defines the trusted request identity contract.
- `TenantContextGuard` fails closed for protected routes when no authenticated principal and tenant membership are present.
- A requested `X-Tenant-ID` must be a single value and match an authorized tenant membership.
- A single-tenant principal may use its only membership without sending the header; multi-tenant principals must select a tenant.
- `TenantContextInterceptor` propagates the validated tenant and subject through asynchronous request execution using Node.js `AsyncLocalStorage`.
- `TenantContextService.require()` fails closed when code attempts to access tenant context outside a tenant-bound execution.
- `withTenantScope()` adds the active tenant predicate to MongoDB filters and rejects a conflicting caller-supplied tenant identifier.
- Health probes are explicitly marked public and are not tenant business routes.

## Authentication integration requirement

The authentication/session guard is not implemented yet. It must run before `TenantContextGuard`, validate the signed session/token, resolve current account status and populate `request.user` from trusted server-side claims. Never populate the principal from request body fields or trust an unverified header. Until that authentication guard exists, protected routes reject requests without a trusted principal; this is intentional fail-closed behavior.

## Repository access rules

- Tenant-owned collection operations must use a repository/data-access boundary that requires `TenantContextService`.
- Every read, update, delete and aggregation must include the active tenant predicate. Aggregation pipelines must inject the tenant match before user-controlled stages.
- Inserts must assign tenantId from trusted context, not payload values.
- Unique indexes for tenant-owned records must include tenantId where uniqueness is tenant-local.
- Cross-tenant references must be validated in the same authorized tenant scope.
- Background jobs, outbox messages, reports, exports, search and offline sync must carry an explicit tenantId and validate it at execution boundaries.
- Platform-wide operations require separate explicit privileged authorization; they must not bypass tenant checks implicitly.

## Required security tests before verification

1. Missing principal returns 401.
2. Missing membership or tenant selection is rejected.
3. Header with multiple values is rejected.
4. Tenant A cannot select tenant B.
5. A conflicting tenantId in a repository filter is rejected.
6. Query helpers always scope to the current tenant.
7. Async work retains tenant and subject context.
8. Health probes remain available without tenant identity.
9. Background work cannot silently fall back to an unscoped collection operation.

## Current status

**In progress — initial enforcement primitives committed.** Full tenant isolation is not yet complete or verified: authentication is absent, repository wrappers are not yet mandatory across all data access, inserts/aggregations/background jobs are not yet guarded, and negative integration tests are pending.
