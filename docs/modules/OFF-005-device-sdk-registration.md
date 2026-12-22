# OFF-005 — ULMS Device SDK and device registration

## Implemented foundation

This increment introduces a deterministic device-enrollment and lifecycle policy:

- Enrollment requests are scoped to a tenant and subject and carry a bounded device identifier, supported platform, normalized display label and SHA-256 public-key thumbprint.
- Enrollment always starts in `pending`; it does not trust a client-supplied active state.
- Approval and reactivation require an actor distinct from the device owner.
- Suspend, reactivate and revoke transitions are explicit, reasoned and optimistic-version checked.
- Revocation is terminal. A revoked device cannot be reactivated through this policy.
- Only a public-key thumbprint is represented; private keys and bearer credentials must never be stored in device metadata.

## Security and integration boundaries

This is a pure policy evaluator, not a production device registry or a cryptographic attestation implementation. The caller must derive tenant and subject from verified server-side identity, verify proof-of-possession against a challenge, persist transitions transactionally, enforce device-specific authorization, write immutable audit/outbox events and protect against duplicate registration. Device keys must be generated and held in platform secure storage where available; this module does not claim that a thumbprint alone proves possession or device integrity.

The browser Device Workspace and OFF-002 scoped cache remain separate capabilities. Device enrollment does not authorize caching restricted academic records, offline mutations, synchronization replay or privileged operations.

## Added proof-of-possession increment

A new pure policy helper issues short-lived, identity-bound challenges and verifies Ed25519 signatures over the complete challenge binding (challenge ID, tenant, subject, device, nonce, issue time and expiry). It rejects malformed/expired challenges, cross-tenant/subject/device replay attempts, malformed signatures and unsupported public-key algorithms. Unit coverage exercises successful proof, binding mismatch, expiry, tampering and unsupported keys.

The verifier intentionally does not persist or consume challenges. Production integration must atomically consume each challenge exactly once with device registration, tenant/device uniqueness, immutable audit and transactional outbox events. The challenge issuer must receive tenant and subject identifiers from trusted server-side identity, never request-body authority. Public keys must be verified and rotated through the platform's credential lifecycle.

## Remaining acceptance

- Device registry collection, strict MongoDB validator, tenant/device uniqueness and version index.
- Authenticated registration, challenge/response proof-of-possession and key rotation/revocation.
- Device-bound sessions and risk-based step-up policy.
- MAC administration and MAD device inventory/revocation visibility.
- Responsive enrollment/review UI, device SDK interfaces for web/iOS/Android and accessible E2E tests.
- Replica-set transaction, cross-tenant negative, replay, key-rotation and concurrent-revocation tests.
- Retention, lost-device response, telemetry and operational runbooks.

OFF-005 remains In progress until the full module acceptance criteria pass. The proof-of-possession verifier is an additional security increment, not a production registry or a completed module.
