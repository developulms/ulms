# ULMS transactional outbox HTTPS webhook contract

## Delivery model

ULMS delivers committed outbox events to a deployment-configured HTTPS endpoint. Delivery is **at least once**, not exactly once. A worker may lose its lease or stop after the receiver commits an event but before ULMS records the acknowledgement. The same event ID can therefore be delivered again. Consumers must implement durable idempotency before applying business effects.

Events are claimed in bounded batches and processed independently. Do not assume global or per-aggregate ordering unless a future transport contract explicitly provides it. Non-2xx responses, network failures, timeouts and redirect responses are delivery failures and enter the outbox retry/dead-letter lifecycle.

## Request

The sender issues an HTTPS POST with:
- Content-Type: application/json
- X-ULMS-Event-Id: stable outbox event ID; use as the consumer idempotency key
- X-ULMS-Event-Type: event type
- X-ULMS-Timestamp: Unix timestamp in seconds
- X-ULMS-Signature: sha256= followed by lowercase hexadecimal HMAC-SHA256

The JSON request body is a stable integration projection containing only `_id`, `tenantId`, `eventType`, `schemaVersion`, `aggregateType`, `aggregateId`, `payload` and `occurredAt`. It deliberately excludes internal delivery state such as `status`, `attempts`, `availableAt`, `updatedAt`, `leaseOwner`, `leaseUntil` and `lastError`; consumers must not depend on worker lease or retry metadata.

The signature is calculated over the exact UTF-8 request body bytes:

**HMAC-SHA256(secret, timestamp + "." + rawBody)**

The receiver must verify the signature against the raw body before parsing or trusting any field. Do not parse and reserialize JSON before signature verification.

## Mandatory receiver verification

1. Require HTTPS at the receiving edge and reject requests with missing, malformed or duplicate authentication headers.
2. Parse the timestamp as a safe integer and enforce a narrow replay window (recommended maximum absolute clock skew: 300 seconds). Synchronize clocks.
3. Recompute HMAC-SHA256 over the timestamp, separator and exact raw request bytes.
4. Decode the supplied hexadecimal signature, validate its fixed length, and compare bytes using a constant-time comparison such as Node.js timingSafeEqual. Do not use ordinary string equality for the MAC.
5. Reject invalid signatures before parsing or acting on event data.
6. Validate the event schema, bounded identifiers, event type and supported schema version. Quarantine unsupported versions; do not silently reinterpret or discard them.
7. Use the signed body’s tenantId only after successful authentication. Resolve tenant-owned resources under that tenant boundary; never infer or override tenant identity from an unsigned header or request parameter.
8. Persist the event ID in a durable idempotency store in the same transaction as the consumer’s business effects. A duplicate event ID must not repeat those effects; acknowledge it with a 2xx response after confirming the original outcome is durable.
9. Return 2xx only after durable acceptance/commit. Return non-2xx when processing has not been durably accepted so ULMS can retry.

## Idempotency retention

Retain idempotency records for at least the maximum ULMS retry/dead-letter replay horizon plus the receiver’s operational replay window. If a dead-letter event can be replayed after the original retention horizon, retain its event ID or a tombstone long enough to prevent duplicate business effects.

## Secret management and rotation

- Configure ULMS_OUTBOX_WEBHOOK_URL as a canonical HTTPS URL without credentials, query parameters or fragments.
- Configure ULMS_OUTBOX_WEBHOOK_SECRET with at least 32 UTF-8 bytes.
- Configure ULMS_OUTBOX_WEBHOOK_TIMEOUT_MS between 1,000 and 30,000 milliseconds.
- Deliver secrets through a deployment secret manager. Never commit them, include them in URLs, expose them in logs or return them in error messages.
- Rotate sender and receiver secrets in a coordinated maintenance window. A future key-ID/dual-key rotation protocol must be designed before overlapping keys are supported.

## Current implementation boundary

The sender implementation is in services/api/src/events/webhook-outbox.transport.ts. It signs exact request bytes, rejects redirects, applies a bounded timeout, does not log response bodies, and releases response streams after the HTTP result is received. It projects the persisted outbox record to the stable public event fields before signing, preventing internal lease ownership, retry counters and operational error metadata from leaking to integrations. The worker processes one bounded batch and exits.

This contract does not claim that a receiver, scheduler, secret manager, production endpoint, production secret, dead-letter administration UI or exactly-once transport has been deployed. Those remain separate implementation and operational deliverables.
