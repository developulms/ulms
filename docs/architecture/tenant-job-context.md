# Trusted tenant context for background jobs

## Security objective

A queue message, event payload or job body is untrusted input. A `tenantId` field in a payload is not proof that the producer may execute work for that tenant. Background work must establish a fresh tenant scope only after authenticating a trusted job envelope and confirming that the authenticated service/actor principal is authorized for the envelope tenant.

## Implemented verification primitive

`services/api/src/tenancy/tenant-job-envelope.ts` provides:

- A typed tenant job envelope containing a stable job ID, tenant, issue/expiry times, trusted principal, payload and signature.
- A required `TrustedTenantJobEnvelopeVerifier` adapter boundary. The adapter must cryptographically verify the signature and enforce issuer, audience, key status/rotation and revocation.
- Structural validation of identifiers (including the 128-character subject identifier limit shared with `TenantContextService`), timestamps, expiry, maximum lifetime and the complete principal contract: unique bounded tenant memberships, roles and permissions; valid active-tenant selection; boolean MFA state; and bounded scalar attributes. Invalid entitlements are rejected before the trusted verifier is called.
- Fail-closed behavior when verification returns false or throws.
- A single deep immutable JSON snapshot of the complete envelope—including metadata, payload and principal (tenant memberships, roles, permissions and attributes)—is created before invoking the verifier. The verifier and eventual tenant execution therefore observe the same producer-independent principal data; mutations to the caller-owned envelope cannot change entitlements while verification is in progress.
- Snapshot construction rejects accessors, non-plain objects and custom-prototype arrays, cycles, non-finite numbers, prototype-sensitive keys, hidden/non-enumerable or symbol properties, and payloads exceeding explicit depth, node, collection-size, key-length or string-length bounds. It also enforces a 1 MiB aggregate serialized JSON budget across the complete envelope, including property names and escaped scalar values, so individually valid strings cannot combine into an unbounded worker-memory allocation. These limits prevent unbounded recursive copying and avoid executing attacker-controlled getters before verification.
- `runVerifiedTenantJob`, which establishes `TenantContextService` only after verification and preserves context through asynchronous execution.
- A short default envelope lifetime (15 minutes) and bounded clock skew (30 seconds), configurable by the trusted worker integration.

Focused tests cover valid asynchronous context propagation, concurrent jobs for separate tenants with interleaved asynchronous execution, context cleanup after handler failure, signature rejection, expiry, future issue time, excessive lifetime, tenant-membership mismatch, malformed identifiers, verifier failure, mutation attempts against nested principal entitlements and attributes while asynchronous signature verification is pending, oversized/deep payloads, accessor properties in payloads and envelope metadata, non-JSON symbol/hidden properties, and malformed principal roles, permissions, active-tenant selection, MFA state or attributes.

## Explicit limitations

This is a verification primitive and adapter contract, **not a production queue or worker runtime**. No queue transport, signature algorithm, key store, producer, scheduler, retry system, dead-letter worker or operational worker deployment is configured by this change. The accepting verifier used in unit tests is a test double and must never be wired into production.

The worker runtime must:
1. Obtain messages only from an authenticated transport.
2. Verify the envelope signature with a production verifier before invoking tenant code.
3. Validate issuer, audience, key rotation/revocation and replay/idempotency policy.
4. Confirm that the signed principal has the required tenant membership and job permissions.
5. Call `runVerifiedTenantJob`; never call `TenantContextService.run` directly with values copied from an unverified message.
6. Re-check authorization and resource ownership at execution time where policy requires it.
7. Include tenant and job correlation IDs in protected audit/telemetry without logging credentials or signatures.
8. Ensure retries and dead-letter replay preserve the authenticated envelope and do not broaden tenant scope.

## Acceptance criteria for production worker integration

- A forged or unsigned message cannot establish tenant context.
- Expired, future-issued, wrong-issuer, wrong-audience, revoked-key and replayed messages are rejected.
- A tenant-A principal cannot execute a tenant-B job.
- Concurrent jobs cannot leak tenant context across asynchronous continuations.
- Missing tenant context fails closed for tenant-owned repository access.
- Job retries, cancellation, dead-lettering and replay retain idempotency and audit attribution.
- Integration tests exercise the actual configured transport and production verifier.
- The worker runtime is deployed and observable before the related module is marked implemented or verified.

## Status

**Verification primitive implemented in this change; production worker integration remains outstanding.** This does not complete PLT-001 or INT-003 and does not change the approved ULMS architecture.
