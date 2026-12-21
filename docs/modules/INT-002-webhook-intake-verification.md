# INT-002 — Inbound webhook intake and verification

**Status:** In progress — signature and envelope verification foundation only.

## Implemented foundation

- HMAC-SHA256 verification over the exact raw request bytes and timestamp, before JSON parsing.
- Constant-time signature comparison and a bounded replay timestamp window.
- Case-insensitive header lookup with missing, duplicate, malformed and ambiguous header rejection.
- Strict UTF-8 JSON parsing, bounded body size and bounded payload depth/collection sizes.
- Signed-header/body identity consistency, envelope field allowlist, tenant/event/aggregate identifiers, schema version and canonical event timestamp validation.
- Deeply immutable verified event result and focused tests for tampering, malformed signatures, replay, identity mismatch, UTF-8, schema, body size and nesting.

## Security and integration boundaries

A valid HMAC proves possession of a shared secret; it does not authorize the event for every downstream action. The caller must resolve the provider secret through IAM-008/approved secret management, select the provider key using INT-001 configuration, bind the signed tenant identifier to trusted provider-to-tenant configuration, and reject any mismatch. Never derive tenant authorization solely from a webhook payload.

## Acceptance still outstanding

- Provider-specific key registration, key identifiers and rotation/overlap through INT-001 and IAM-008.
- Durable tenant-scoped receipt/idempotency records with unique indexes.
- Atomic receipt reservation and business processing using MongoDB replica-set transactions.
- Authenticated HTTP intake routes, provider-specific schemas, rate limits and quarantine handling.
- Concurrent duplicate, replay-after-commit and cross-tenant negative integration tests.
- Audit/outbox integration, operational metrics, alerting and MAC/MAD visibility.

INT-002 remains partial. This increment verifies signatures and envelope shape only; it does not persist receipts, deduplicate events or execute business effects.
