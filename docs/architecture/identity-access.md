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
- Authentication guard for bearer credentials.
- Default unconfigured resolver rejects credentials. This is intentionally fail-closed; no production identity provider is configured yet.
- Tenant membership guard and asynchronous tenant context.
- Route-level RBAC metadata and guard for required permissions / allowed roles.
- Service-level ABAC evaluator supports same-tenant resource enforcement, required permissions, role constraints, MFA requirements and safe attribute conditions including path-to-path comparisons.
- Authorization decisions now take roles, permissions, MFA state and subject attributes exclusively from the trusted principal bound to the active tenant execution context. A caller-supplied subject object is not an entitlement source, even when its subject ID matches the authenticated identity. ABAC path resolution and the top-level subject/resource tenant selectors read own data properties only; inherited or accessor-backed selectors are rejected without invoking getters. The `in` and `contains` operators validate dense, bounded arrays of the native Array prototype and own data entries before comparison. The authorization decision boundary independently revalidates the trusted principal's tenant memberships, roles and permissions as bounded, unique, trimmed identifiers in native dense arrays; malformed principal claims fail closed even if a context producer bypasses the normal snapshot boundary. Custom-prototype, sparse, oversized, accessor-backed, symbol-bearing and extra-property arrays fail closed; policy evaluation never invokes array getters.
- Tests cover tenant scope, cross-tenant denial, owner conditions, permissions and MFA policy decisions, caller-supplied privilege-escalation attempts, missing trusted-principal context, accessor-backed resource/environment attributes and malformed condition arrays.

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
