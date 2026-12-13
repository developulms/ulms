# Phase 175 — gradebook draft score input integrity

**Status:** implementation submitted for automated verification.

## Delivered
- Adds a typed score payload builder for gradebook draft score mutations.
- Validates numeric text without accepting hexadecimal, exponent notation, empty or non-finite values.
- Enforces the assessment's finite positive maximum and the inclusive 0-to-maximum score range.
- Validates enrollment identifiers and safe non-negative optimistic revision numbers.
- Keeps the existing tenant-scoped score endpoint and expectedRevision concurrency contract.
- Adds focused regression tests for boundary values, malformed numeric input and revision integrity.

## Security and integrity boundary
Client validation is defense-in-depth only. Server-side enrollment membership, tenant isolation, assessment lifecycle, score range, permission and transactional audit checks remain authoritative. Scores remain drafts and are not published by this change.

## Acceptance checks
- Invalid scores are rejected before the score API mutation.
- Valid scores produce deterministic numeric payloads.
- Every write retains the expected enrollment revision.
