# INT-002 — Inbound webhook intake and verification

## Implemented increment

Adds a reusable inbound webhook verification policy for the ULMS signed event envelope. The verifier authenticates the exact raw request bytes using HMAC-SHA256 over timestamp, separator and body; validates a bounded timestamp replay window; rejects ambiguous/missing headers; compares MAC bytes using a constant-time comparison; and parses JSON only after authentication.

After verification it checks the envelope allowlist, bounded event/tenant/aggregate identifiers, schema version, event timestamp, and consistency between signed body event identity and the event ID/type headers. The body is capped at 300 KiB. Focused tests cover raw-body tampering, invalid signatures, missing/duplicate headers, replay, identity mismatch, schema and payload bounds.

## Security and integration boundaries

The caller must preserve and pass the exact raw request bytes before any JSON parser or body transformation. The secret must come from deployment secret management and must never be accepted from the webhook request. A valid HMAC proves possession of the shared secret, not that the event is authorized for every downstream action.

## Acceptance still outstanding

- Provider-specific secret/key rotation and endpoint registration through INT-001.
- Durable tenant-scoped receipt/idempotency records with unique indexes.
- Atomic receipt reservation and business processing using MongoDB replica-set transactions.
- Authenticated HTTP intake routes, rate limits, provider-specific schemas and quarantine handling.
- Replay-after-commit, concurrent duplicate and cross-tenant negative integration tests.
- Audit/outbox integration, operational metrics, alerting and MAC/MAD visibility.

INT-002 remains **In progress**, not complete. This increment verifies signatures and envelope shape only; it does not persist receipts, deduplicate events or execute business effects.
