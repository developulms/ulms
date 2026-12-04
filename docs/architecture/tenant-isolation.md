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

A bearer authentication guard and `TrustedCredentialResolver` adapter boundary are implemented and run before tenant membership enforcement. The configured default resolver intentionally rejects every credential; a production OIDC/SAML/enterprise identity adapter, session lifecycle and account-state lookup are not configured. The production resolver must validate signed credentials and populate `request.user` only from trusted server-side claims. Never populate the principal from request body fields or trust an unverified header.

## Repository access rules

- Tenant-owned collection operations must use `TenantMongoCollectionFactory` and `TenantMongoCollection`.
- The current `TenantMongoCollection` boundary scopes reads, updates, deletes, counts and aggregations to the active tenant; inserts derive `tenantId` from trusted context and reject conflicting payload values. Update pipelines are explicitly rejected because aggregation-expression rewrites are not covered by the tenant ownership operator validator.
- Update operations reject tenant ownership reassignment and reject accessor-backed, symbol-bearing or non-plain update envelopes without invoking getters. Aggregation validation recursively inspects own data properties only, rejects accessor-backed pipeline expressions, sparse or custom-prototype arrays, and non-plain objects, and blocks cross-collection and write aggregation stages.
- An automated API test scans TypeScript source and fails when raw MongoDB collection access appears outside an explicit infrastructure allowlist.
- The current allowlist is deliberately narrow: the tenant collection factory itself; schema migration code, which operates at database/schema scope; and `OutboxRepository`, which claims events across tenants for the platform dispatcher.
- `OutboxRepository` is a privileged cross-tenant worker boundary, not a tenant-domain repository. It currently uses raw collection operations by design, but a dedicated authenticated system-worker execution identity, authorization policy, audit trail and lifecycle controls remain required before production worker activation. This exception must not be copied by domain modules.
- Unique indexes for tenant-owned records must include tenantId where uniqueness is tenant-local.
- Cross-tenant references must be validated in the same authorized tenant scope.
- Background jobs, outbox messages, reports, exports, search and offline sync must carry an explicit tenantId and validate it at execution boundaries.
- Platform-wide operations require separate explicit privileged authorization; they must not bypass tenant checks implicitly.

## Security verification coverage and remaining tests

Unit tests cover tenant context requirements, asynchronous context propagation, tenant query scoping, tenant-scoped CRUD/aggregation, conflicting tenant filters, immutable tenant ownership across supported update operators, and rejection of prohibited aggregation stages nested inside pipeline expressions or hidden inside prototype-bearing inputs. The repository-boundary test scans API TypeScript sources and rejects raw collection access outside the explicit infrastructure allowlist. Authentication tests cover missing/unresolved bearer credentials, duplicate Authorization headers and trusted-principal attachment. Dedicated guard tests cover tenant membership selection, duplicate X-Tenant-ID headers and cross-tenant selection denial. Remaining verification includes HTTP-level guard/interceptor ordering, health-route accessibility, privileged outbox worker identity and audit, background-job tenant propagation and live MongoDB replica-set integration.

## Current status

**In progress — tenant-scoped repository primitives and an automated raw-access boundary guard are implemented in the API test suite.** Full tenant isolation is not yet complete or verified: no production credential resolver is configured, the cross-tenant outbox worker lacks its dedicated privileged execution identity, background-job propagation and HTTP-level integration tests remain pending, and live replica-set verification is outstanding.
