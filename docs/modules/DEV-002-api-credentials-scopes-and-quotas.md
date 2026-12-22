# DEV-002 — API credentials, scopes and quotas

**Programme status:** In progress on primary mainline after PR #982; partial and not accepted. The registered-scope enforcement change in this PR is an additional security increment, not a module-count change.  
**Dependencies:** IAM-005 privileged access management; DEV-001 developer API gateway and contracts.

## Purpose

Issue, scope, evaluate, rate-limit and revoke application/API credentials without exposing raw secret material or bypassing tenant and platform authorization boundaries.

## Implemented foundation

- Creates immutable credential metadata from a separately trusted actor and tenant context.
- Supports tenant-scoped and platform-scoped credentials; platform credentials require explicit platform actor scope and cannot be used in tenant contexts.
- Stores only a SHA-256 credential hash and a non-secret environment-matched key prefix. Raw API key material is not accepted by the policy.
- Requires one to thirty unique explicit scopes selected from a trusted DEV-001 registered-scope set; unknown and deregistered scopes fail closed.
- Requires bounded request quotas, environment binding, idempotency key and a maximum 366-day lifetime.
- Evaluates a presented credential hash with constant-time comparison, trusted tenant/platform context, environment, registered scope, issue/expiry time, status and a quota-window snapshot.
- Provides optimistic-versioned revocation with actor attribution, a reason and a timestamp that cannot predate issuance.
- Focused tests cover tenant/platform scope, hash mismatch, scope/environment denial, expiry, quota exhaustion/reset, permission denial, revocation chronology, registry drift, sparse arrays, accessors, symbol keys and malformed stored metadata.

## Security and architecture invariants

1. Generate raw secrets only at a secure service boundary using a cryptographically secure random source; display once and never persist or log the raw value.
2. Persist only a one-way digest and non-secret prefix. Secret hashing/peppering and key management remain a service/KMS responsibility.
3. Derive tenant and actor from authenticated server-side identity; caller-supplied tenant, owner, scopes or platform access are not trusted.
4. Every credential is bound to an explicit tenant or platform scope, environment, registered scopes and bounded quota.
5. The policy's quota evaluation is advisory until an atomic transactional/distributed quota reservation is performed before request execution.
6. Revoke/rotate transitions must use optimistic concurrency and invalidate caches/active sessions before subsequent requests.
7. Credential issuance, revocation, rotation, quota reservation and audit/outbox events require durable idempotency and transactional persistence.

## Not yet implemented / acceptance gaps

- IAM-005-backed grant/session verification and scope approval workflow.
- Cryptographic key generation, secure secret delivery, pepper/KMS/HSM integration and key rotation.
- Durable credential registry, unique tenant/idempotency indexes, revocation propagation and cache invalidation.
- Atomic distributed quota counters, burst controls, abuse detection and per-route contract enforcement.
- Authenticated developer portal/API, credential listing, one-time secret reveal, rotation and recovery workflows.
- API gateway middleware integration with DEV-001 route contracts.
- Usage analytics, audit/outbox, retention and anomaly alerts.
- Replica-set race/replay tests, browser E2E, load tests and WCAG 2.2 acceptance.

**Current acceptance:** pure metadata, request-evaluation and revocation policies with focused unit tests only. DEV-002 remains In progress and must not be called complete.
