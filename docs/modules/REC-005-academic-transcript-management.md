# REC-005 — Academic transcript management

**Status:** In progress — deterministic immutable transcript snapshot policy only. Transactional storage, issuer authorization, official rendering and student workspace remain outstanding.

## Delivered foundation

- `services/api/src/records/transcript-snapshot.mjs` creates immutable tenant-bound snapshots from finalized result records.
- Trusted tenant ID is supplied separately from client payload; client-supplied tenant identifiers are rejected.
- Result records are strictly validated; unknown keys, accessors and malformed object prototypes are rejected.
- Snapshot records are sorted deterministically and hashed using canonical SHA-256 serialization.
- Digest verification uses constant-time comparison. The digest is an integrity checksum, not a digital signature or issuer authentication.
- Timezone-aware timestamps, positive revision/attempt numbers, bounded credit precision, duplicate result IDs and duplicate course-offering attempts are validated.
- Regression tests cover tampering, deterministic ordering, strict payload shape, tenant binding and immutability.

## Required acceptance

1. Read only finalized, approved and released results from trusted tenant-scoped records.
2. Enforce student self-access, registrar/issuer permissions and institutional transcript policies.
3. Persist immutable transcript revisions with replica-set transactions, idempotency, audit and transactional outbox.
4. Add institutional issuer signing, verification references, revocation and reissue workflows.
5. Render official accessible transcript documents with provenance and verification.
6. Integrate student self-service and registrar workspaces with authorized APIs.
7. Test cross-tenant access, concurrent revision issuance, tampering, revocation and recovery against a real replica set.
8. Complete browser, accessibility, retention and operational acceptance.

No official transcript issuance, signature, registry write or student record publication is claimed by this policy foundation.
