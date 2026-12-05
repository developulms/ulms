# ULMS tenant context and isolation foundation

## Security boundary

Tenant selection is never proof of tenant membership. The trusted identity/session layer must validate the credential first and populate the request principal. Tenant context is then selected only from that principal's authorized tenant memberships. A caller-supplied `X-Tenant-ID` is an untrusted selector and is accepted only when the authenticated principal is a member.

## Implemented API foundation

- `UlmsAuthenticatedPrincipal` defines the trusted request identity contract.
- `TenantContextGuard` fails closed for protected routes when no authenticated principal and tenant membership are present.
- A requested `X-Tenant-ID` must be a single, non-empty, trimmed identifier of at most 128 characters and match an authorized tenant membership; malformed or repeated selectors are rejected rather than silently treated as absent.
- A single-tenant principal may use its only membership without sending the header; multi-tenant principals must select a tenant.
- `TenantContextInterceptor` propagates the validated tenant and subject through asynchronous request execution using Node.js `AsyncLocalStorage`.
- `TenantContextService.run()` validates bounded tenant/subject identifiers and validates an optional principal before storing it: tenant memberships, roles and permissions must be bounded, unique identifiers; the active tenant must be a member; MFA state must be boolean; and attributes must be a bounded plain record of finite scalar values without prototype-sensitive keys. It stores copied/frozen lists and a frozen null-prototype attribute record. Caller mutation after context establishment cannot change the stored tenant membership or entitlements. Snapshot creation reads own data properties only for both the context envelope and principal, rejects accessor-backed claims, sparse/decorated arrays and symbol properties, and does not invoke caller-provided getters.
- Entitlement arrays must be ordinary native arrays with enumerable own data indices; custom prototypes, sparse arrays, accessors, symbols, non-enumerable indices and extra properties are rejected.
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
- Background jobs, outbox messages, reports, exports, search and offline sync must carry an explicit tenantId and validate it at execution boundaries.
- The new `runVerifiedTenantJob()` primitive establishes background-job tenant context only after a trusted verifier authenticates an immutable job-envelope snapshot and the signed principal is a member of the envelope tenant. See [trusted tenant context for background jobs](tenant-job-context.md). This is a verification boundary only; a production queue/worker and cryptographic verifier are not configured.
- Platform-wide operations require separate explicit privileged authorization; they must not bypass tenant checks implicitly.


- Tenant update envelopes and operator maps must be plain records containing own enumerable data properties only; tenant ownership reassignment is rejected. Update pipelines remain disabled until an expression-aware ownership validator exists.
- Tenant aggregation validation recursively inspects own data properties, requires dense native arrays and plain objects, rejects accessor-backed or prototype-bearing structures, and blocks cross-collection and write stages even when nested inside expressions.
- An automated API test scans TypeScript source and rejects raw MongoDB collection access outside a narrow infrastructure allowlist. The outbox repository is a privileged cross-tenant infrastructure boundary and must not be copied by domain modules.

## Security verification coverage and remaining tests

Unit tests cover tenant context requirements, immutable principal snapshots, nested/asynchronous context isolation, tenant query scoping, tenant-scoped CRUD/aggregation, conflicting tenant filters and immutable tenant ownership. Authentication tests cover missing/unresolved bearer credentials, duplicate Authorization headers and trusted-principal attachment. Dedicated guard tests cover tenant membership selection, duplicate X-Tenant-ID headers and cross-tenant selection denial. The interceptor lifecycle suites verify tenant context in asynchronous Promise and Observable handler execution, independent context for concurrent tenant-bound Observable subscriptions, absence of tenant context for public infrastructure requests, handler-error propagation and no context leakage into the caller after completion. Remaining verification includes HTTP-level guard/interceptor ordering, health-route accessibility, mandatory repository-boundary enforcement, background-job tenant propagation and live MongoDB replica-set integration.

## Current status

**In progress — initial enforcement primitives and focused unit tests committed.** Full tenant isolation is not yet complete or verified: no production credential resolver is configured, repository-boundary adoption is not yet mandatory across all data access, background-job propagation and HTTP-level integration tests remain pending.
