# Tenant context and isolation foundation

## Security boundary

Tenant selection is never proof of tenant membership. The trusted identity/session layer must validate the credential first and populate the request principal. Tenant context is then selected only from that principal's authorized tenant memberships. A caller-supplied `X-Tenant-ID` is an untrusted selector and is accepted only when the authenticated principal is a member.

## Implemented API foundation

- `UlmsAuthenticatedPrincipal` defines the trusted request identity contract.
- `TenantContextGuard` fails closed for protected routes when no authenticated principal and tenant membership are present.
- A requested `X-Tenant-ID` must be a single value and match an authorized tenant membership.
- A single-tenant principal may use its only membership without sending the header; multi-tenant principals must select a tenant.
- `TenantContextInterceptor` propagates the validated tenant and subject through asynchronous request execution using Node.js `AsyncLocalStorage`; dedicated tests cover Promise continuations, concurrent tenant-bound Observable subscriptions and non-leakage to the caller.
- `TenantContextService.require()` fails closed when code attempts to access tenant context outside a tenant-bound execution.
- `withTenantScope()` adds the active tenant predicate to MongoDB filters and rejects a conflicting caller-supplied tenant identifier.
- Health probes are explicitly marked public and are not tenant business routes.

## Authentication integration requirement

A bearer authentication guard and `TrustedCredentialResolver` adapter boundary are implemented and run before tenant membership enforcement. The configured default resolver intentionally rejects every credential; a production OIDC/SAML/enterprise identity adapter, session lifecycle and account-state lookup are not configured. The production resolver must validate signed credentials and populate `request.user` only from trusted server-side claims. Never populate the principal from request body fields or trust an unverified header.

## Repository access rules

- Tenant-owned collection operations must use a repository/data-access boundary that requires `TenantContextService`.
- The current `TenantMongoCollection` boundary scopes reads, updates, deletes, counts and aggregations to the active tenant; inserts derive `tenantId` from trusted context and reject conflicting payload values.
- Update operations reject tenant ownership reassignment. The current wrapper blocks cross-collection and write aggregation stages.
- Every domain repository must adopt this boundary; direct `MongoService.db.collection()` access remains possible for infrastructure code and is not yet prohibited by an automated import/lint boundary.
- Unique indexes for tenant-owned records must include tenantId where uniqueness is tenant-local.
- Cross-tenant references must be validated in the same authorized tenant scope.
- Background jobs, outbox messages, reports, exports, search and offline sync must carry an explicit tenantId and validate it at execution boundaries. A worker must authenticate/validate its trusted job envelope, confirm the tenant is authorized for that job, and establish a fresh `TenantContextService.run()` scope before calling tenant repositories. Never trust a tenantId copied from an arbitrary payload, and never reuse an HTTP request context in a worker.
- Platform-wide operations require separate explicit privileged authorization; they must not bypass tenant checks implicitly.

## Security verification coverage and remaining tests

Unit tests cover tenant context requirements, asynchronous context propagation, tenant query scoping, tenant-scoped CRUD/aggregation, conflicting tenant filters and immutable tenant ownership. Authentication tests cover missing/unresolved bearer credentials, duplicate Authorization headers and trusted-principal attachment. Dedicated guard tests now cover tenant membership selection, duplicate X-Tenant-ID headers and cross-tenant selection denial. Remaining verification includes HTTP-level guard/interceptor ordering, health-route accessibility, mandatory repository-boundary enforcement, an implemented background-job envelope/context adapter and live MongoDB replica-set integration. The interceptor tests verify request Observable context propagation; they do not claim that a worker runtime has been implemented.

## Current status

**In progress — initial enforcement primitives and focused unit tests committed.** Full tenant isolation is not yet complete or verified: no production credential resolver is configured, repository-boundary adoption is not yet mandatory across all data access, background-job propagation and HTTP-level integration tests remain pending.
