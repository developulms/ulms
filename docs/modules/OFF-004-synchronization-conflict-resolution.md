# OFF-004 — Synchronization conflict resolution

**Status:** In progress — deterministic conflict-decision policy foundation only.

## Implemented foundation

- Validates tenant, resource and mutation identifiers and monotonic server/base versions.
- Classifies conflicts using explicit resource types and field-level change sets.
- Applies a local mutation only when the authoritative server version still equals the mutation's base version.
- Allows disjoint-field merge decisions only for explicitly low-risk draft notes and personal preferences.
- Requires manual review for overlapping fields and for protected/non-mergeable domains.
- Explicitly prohibits automatic merge for grades, transcripts, financial ledgers, identity, enrollment, attendance and assessments.
- Does not use timestamps or last-write-wins to decide conflicts.
- Returns immutable decisions and deterministic reason codes without mutating or persisting records.
- Includes focused tests for safe apply, low-risk disjoint changes, overlapping fields, protected resources and invalid input.

## Not yet implemented

- OFF-003 durable synchronization engine and authenticated mutation replay integration.
- Domain-specific merge executors for approved low-risk records.
- Durable conflict records, user review workspace, resolution decisions and immutable audit history.
- Revalidation of tenant context, authorization, server version and idempotency at commit time.
- Queue replay ordering, retries, dead-letter recovery and conflict notification.
- Browser/PWA offline-to-online conflict journeys and accessibility verification.
- Replica-set, multi-worker concurrency, load, security and end-to-end acceptance.

## Safety invariant

Grades, transcripts, financial ledgers, identity, enrollment, attendance and assessments must never be resolved through last-write-wins or automatic field merging. The policy's merge decision is advisory and does not authorize persistence; the caller must revalidate tenant, principal, permissions, versions and mutation idempotency inside the authoritative transaction.

## Acceptance gate

OFF-004 remains **In progress** until the policy is integrated with OFF-003 durable synchronization, conflicts are persisted and audited, users can resolve eligible conflicts, protected academic/financial/identity data is guarded by negative tests, and exact-head replica-set, multi-worker, browser, accessibility and load tests pass.
