# ULMS identity and authorization foundation

## Security layers

1. **Credential authentication:** a trusted credential resolver verifies the bearer credential, issuer/signature/audience/expiry, revocation and account state. It must resolve current tenant memberships and entitlements, not trust client-supplied role or tenant claims.
2. **Tenant selection:** the tenant guard validates the selected tenant against the authenticated principal.
3. **RBAC:** route metadata declares required permissions and allowed roles. The authorization guard denies missing permissions/roles.
4. **ABAC:** business services evaluate trusted subject, resource, action and environment attributes through the authorization service. Resource ownership and tenant scope must come from trusted repository reads.
5. **MFA:** sensitive policies require an MFA-verified assertion supplied by the trusted authentication resolver. Request payloads and headers cannot set MFA state.
6. **Privileged access:** platform-level operations require a separate explicit privileged policy, step-up authentication, audit evidence and narrowly scoped authorization. They must not bypass tenant authorization implicitly.

## Implemented foundations

- Trusted credential resolver interface for replaceable identity-provider/session adapters.
- Authentication guard for bearer credentials. Resolver-returned principals are inspected through own data descriptors only, then copied into a fresh deeply immutable request snapshot; downstream handlers never retain the resolver's mutable object. Subject, tenant membership, role and permission lists must be bounded, unique, trimmed identifiers in dense native arrays. Scalar attributes are bounded and copied into a frozen null-prototype record. Accessor-backed claims, unknown principal properties, custom-prototype/sparse/decorated arrays, unsafe attributes and malformed active-tenant or MFA claims fail closed without invoking caller-provided getters.
- The OIDC credential verifier accepts only RS256-signed bearer JWTs and validates issuer, audience, expiration, not-before, issued-at, key ID and signature against a bounded, cached HTTPS JWKS response. Unsupported algorithms and all verification/network failures fail closed.
- The MongoDB identity directory resolves active memberships only when the tenant registry is also active. Tenant IDs, roles, permissions and scalar attributes are read from server-controlled membership records; JWT role/tenant claims are ignored.
- Membership entitlements are tenant-specific. The `X-Tenant-ID` header is only an untrusted selection hint; the directory verifies membership and returns roles/permissions for that one tenant. Entitlements are never unioned across tenants.
- Migration `0006` creates the `tenant_memberships` collection with strict document validation and unique `(tenantId, subjectId)` plus subject/status indexes.
- The provider factory remains fail-closed when OIDC configuration is absent or MongoDB is unavailable. No production identity provider is configured yet.
- Tenant membership guard and asynchronous tenant context.
- Route-level RBAC metadata and guard for required permissions / allowed roles. For routes declaring RBAC requirements, the guard also requires the validated selected tenant (`ulmsTenantId`) to be present and included in the authenticated principal's tenant memberships before evaluating permissions or roles. It independently rejects malformed, oversized, empty or whitespace-padded tenant, membership, role and permission identifiers, including sparse, custom-prototype or accessor-backed entitlement arrays rather than relying solely on TypeScript types or adapter validation. This explicit check is necessary because NestJS guards execute before interceptors establish the asynchronous tenant context.
- Service-level ABAC evaluator supports same-tenant resource enforcement, required permissions, role constraints, MFA requirements and safe attribute conditions including path-to-path comparisons.
- Tests cover tenant scope, cross-tenant denial, owner conditions, permissions and MFA policy decisions. Route-guard tests cover missing principals, missing or invalid tenant selection, cross-tenant denial, permission/role enforcement, malformed entitlement collections (including custom-prototype arrays) and bounded identifier validation. Authentication tests cover malformed resolver principals, sparse/accessor/custom-prototype/decorated arrays, duplicate memberships, immutable request snapshots, defensive copies of scalar attributes and safe rejection without getter invocation.


The ABAC decision boundary independently revalidates the trusted principal's tenant memberships, roles and permissions as bounded, unique, trimmed identifiers in native dense arrays. Malformed principal claims fail closed even if a context producer bypasses the normal snapshot boundary. Custom-prototype, sparse, oversized, accessor-backed, symbol-bearing and extra-property arrays are rejected without invoking array getters.

## Provider implementation contract

A production resolver must:
- Validate credential signature and approved issuer/audience.
- Enforce expiry, not-before, revocation and session/device status.
- Resolve the current account status and current tenant memberships.
- Resolve roles and permissions from server-controlled assignments/policies.
- Set `mfaVerified` only after successful verification in the current session and appropriate freshness window.
- Return a minimal principal; never include secrets or unnecessary personal data.
- Avoid logging bearer credentials or raw session identifiers.

## Not yet implemented

- Production OIDC issuer registration, discovery and deployment configuration; SAML/enterprise federation adapters.
- Login, logout, refresh, session issuance, revocation and recovery workflows.
- Membership, role and permission administration/provisioning workflows and audit trails.
- MFA enrollment, challenge, recovery and step-up workflows.
- Privileged platform identity and policy implementation.
- Audit-event persistence and security event alerting.
- End-to-end HTTP authentication and authorization tests against a configured OIDC test issuer and MongoDB replica set.

## OIDC deployment configuration

The API can select the OIDC verifier only when all of the following are present and valid:

- `OIDC_ISSUER` — exact HTTPS issuer identifier.
- `OIDC_AUDIENCE` — expected API audience.
- `OIDC_JWKS_URI` — HTTPS signing-key endpoint.
- `MONGODB_URI` and the applied migration set, including migration `0006`.
- `OIDC_MFA_AMR_VALUES` is optional; by default, the verifier recognizes `mfa`, `otp`, `hwk`, `webauthn`, `fido` and `swk` as MFA authentication methods.

The verifier does not issue tokens, create accounts or grant memberships. Token revocation/introspection, account suspension state, device/session status and provider logout are not yet implemented; deployments must not treat this adapter as production-complete until those controls are added and verified. An operator must configure the trusted issuer and provision active tenant membership records through a separately authorized workflow before protected routes can authenticate users.

**Status:** OIDC token verification and server-controlled tenant membership lookup are implemented with fail-closed defaults. Identity and authorization are still not production-ready: no issuer is configured, membership provisioning and account lifecycle workflows are absent, and HTTP integration against a real/test OIDC issuer remains required. Protected routes reject requests until OIDC configuration, MongoDB and active tenant memberships are available.
