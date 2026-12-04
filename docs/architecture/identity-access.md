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
- The authentication guard validates and copies the resolver principal into an immutable snapshot before attaching it to the request. Tenant memberships and entitlements must be unique, bounded, and well-formed; an active tenant must belong to the authenticated membership set.
- Principal attributes are bounded to a small scalar-only record, reject prototype-sensitive keys and are frozen with the principal snapshot. Snapshot construction reads own data properties only (never invokes resolver-provided getters), and rejects accessor-backed claims, sparse/decorated entitlement arrays, symbol properties, custom-prototype arrays and non-enumerable entitlement indices.
- Entitlement arrays must be ordinary native arrays with enumerable own data indices; custom prototypes, sparse arrays, accessors, symbols and extra properties are rejected before the snapshot is accepted.
- Default unconfigured resolver rejects credentials. This is intentionally fail-closed; no production identity provider is configured yet.
- Tenant membership guard and asynchronous tenant context.
- Route-level RBAC metadata and guard for required permissions / allowed roles.
- Service-level ABAC evaluator supports same-tenant resource enforcement, required permissions, role constraints, MFA requirements and safe attribute conditions including path-to-path comparisons.
- Tests cover immutable principal snapshots, malformed and duplicate memberships/entitlements, invalid active-tenant selection, bounded attributes, accessor safety, malformed array shapes, tenant scope, cross-tenant denial, owner conditions, permissions and MFA policy decisions.

## Provider implementation contract

A production resolver must:
- Validate credential signature and approved issuer/audience.
- Enforce expiry, not-before, revocation and session/device status.
- Resolve the current account status and current tenant memberships.
- Resolve roles and permissions from server-controlled assignments/policies.
- Set `mfaVerified` only after successful verification in the current session and appropriate freshness window.
- Return a minimal principal; never include secrets or unnecessary personal data.
- Avoid logging bearer credentials or raw session identifiers.

The guard validates the shape and immutability of the returned principal; it does not verify credential cryptography, issuer, expiry, revocation or identity-provider policy. Those remain the trusted resolver's responsibility.

## Not yet implemented

- Concrete OIDC/SAML/enterprise identity provider adapters.
- Login, logout, refresh, session issuance, revocation and recovery workflows.
- Account, membership, role and permission persistence.
- MFA enrollment, challenge, recovery and step-up workflows.
- Privileged platform identity and policy implementation.
- Audit-event persistence and security event alerting.
- End-to-end authentication and authorization integration tests.

**Status:** Identity and authorization foundations are in progress, not production-ready. Protected routes reject requests until a trusted credential resolver is configured.
