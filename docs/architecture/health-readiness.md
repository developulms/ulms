# API health and readiness contract

## Liveness

`GET /api/health/live` reports whether the API process can respond. It deliberately does not depend on MongoDB or external identity infrastructure so an orchestrator can distinguish a live process from a process whose dependencies are unavailable.

## Readiness

`GET /api/health/ready` reports whether the API may receive production traffic. It requires both:

1. MongoDB responds to the configured health ping.
2. A trusted credential resolver explicitly reports that a production-capable authentication provider is configured.

The default `UnconfiguredCredentialResolver` always reports unconfigured and rejects every credential. Consequently, a fresh installation cannot report ready merely because MongoDB is reachable. This is intentional fail-closed behavior; it does not claim that an identity provider, session lifecycle, MFA, or account-recovery workflow has been implemented.

A future identity-provider adapter must implement `TrustedCredentialResolver.isConfigured()` and return true only after its required issuer, audience, signing-key, revocation/session, and account-status configuration has been validated. Its `resolve()` method must return only a verified principal with current tenant memberships and entitlements.

## Operational interpretation

- Liveness success + readiness failure: process is running but must not receive production traffic.
- MongoDB unavailable: readiness fails.
- Authentication provider unconfigured: readiness fails even when MongoDB is healthy.
- Readiness success: confirms only the two dependencies above; it is not a production certification and does not prove MFA, backups, event transport, or disaster recovery.

The readiness endpoint is public by design for orchestrator probes and must not expose credentials, tenant data, or detailed provider secrets.
