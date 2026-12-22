# REC-005 — Academic transcript integrity snapshots

## Scope

This increment provides a deterministic transcript snapshot builder for finalized academic result records. It is a domain-policy foundation only and does not complete REC-005.

## Contract

A snapshot is scoped to a trusted tenant and student, has a positive revision, and records an issuance timestamp with an explicit timezone. Each record captures its source result identifier, course offering, course identity, attempt, credits, grade code and label, and finalization timestamp. Records are sorted deterministically before hashing.

The builder rejects client-supplied tenant identifiers, unknown fields, accessor-backed properties, empty transcripts, malformed identity fields, invalid timestamps, non-positive or over-precision credits, invalid attempt/revision values, duplicate source-result identifiers and duplicate attempts for the same course offering. The resulting payload and record collection are immutable.

A SHA-256 digest is calculated over a canonical serialization. Verification uses a constant-time digest comparison and detects content changes relative to the stored digest. This digest is an integrity checksum, not a digital signature, proof of issuer identity, or replacement for protected storage and access controls.

## Remaining acceptance

- Read only approved, released and immutable results from trusted tenant-scoped academic records.
- Enforce student and issuer authorization and institutional transcript policy.
- Persist immutable revisions with MongoDB transactions, audit and outbox integration.
- Add official document rendering, verification references, revocation/reissue lifecycle and delivery controls.
- Integrate transcript management workspace and student self-service.
- Add replica-set tenant-isolation, concurrent revision, tamper and authorization acceptance tests.

## Tests

The transcript-snapshot.test.mjs suite covers deterministic ordering, digest verification, tamper detection, duplicate prevention, strict tenant/payload boundaries, invalid data, explicit timezones and immutability.
