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
- Default unconfigured resolver rejects credentials. This is intentionally fail-closed; no production identity provider is configured yet.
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

- Concrete OIDC/SAML/enterprise identity provider adapters.
- Login, logout, refresh, session issuance, revocation and recovery workflows.
- Account, membership, role and permission persistence.
- MFA enrollment, challenge, recovery and step-up workflows.
- Privileged platform identity and policy implementation.
- Audit-event persistence and security event alerting.
- End-to-end authentication and authorization integration tests.

**Status:** Identity and authorization foundations are in progress, not production-ready. Protected routes reject requests until a trusted credential resolver is configured.
