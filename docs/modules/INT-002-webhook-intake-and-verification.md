# INT-002 — Webhook intake and verification

## Implemented foundation

`services/api/src/integrations/webhook-intake-verifier.ts` aligns with the outbound outbox webhook contract:
- Verifies HMAC-SHA256 over exact raw bytes using `timestamp + "." + rawBody`.
- Uses constant-time MAC comparison and rejects malformed or duplicate authentication headers.
- Enforces a bounded timestamp replay window (default 300 seconds; configurable only within a bounded maximum).
- Bounds secret/body sizes, validates signed event identifiers and type, and checks header/body identity.
- Parses JSON only after authentication, enforces the stable eight-field envelope and freezes the returned envelope/payload.
- Uses generic authentication errors to avoid revealing which check failed.

Focused tests cover valid delivery, tampering, stale timestamps, duplicate headers, identity mismatch, unexpected fields, invalid secrets and oversized bodies.

## Required before production acceptance
1. Mount an HTTP intake controller with raw-body preservation, HTTPS edge enforcement, request-size limits and rate limiting.
2. Resolve tenant-scoped sender secrets through the approved secret manager and trusted endpoint/provider identity.
3. Persist an idempotency receipt keyed by event ID and commit it atomically with consumer business effects.
4. Add durable replay/tamper monitoring, unsupported-version quarantine, key IDs/rotation and secret revocation.
5. Add replica-set HTTP tests for concurrent duplicates, cross-tenant isolation, transaction rollback, replay, rotation and acknowledgement.
6. Expose bounded verification health and controls through MAC/MAD with permission and audit checks.

**Status: In progress, not complete.** This helper does not mount an endpoint, persist idempotency, resolve production secrets or execute consumer effects. Timestamp freshness is not a substitute for durable event-ID deduplication.
