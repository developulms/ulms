# REC-004 — Academic record management

**Status:** In progress — immutable result history and verified student access slice.

## Implemented on the audited main branch

The academic Gradebook domain already provides a tenant-scoped academic-history foundation:

- Immutable course-result snapshots with a strict MongoDB validator, tenant/snapshot unique index and bounded history index.
- Snapshot provenance hashing and integrity verification before academic-history results are returned.
- Append-only release decision events (release, supersede, revoke) with idempotency keys, integrity hashes and a versioned current-release state.
- Transactional outbox events for result snapshot/release reads and release transitions.
- Student identity links between a verified tenant student membership and an institutional student resource, with unique active-link constraints, link/revoke lifecycle and audit/outbox evidence.
- Student self-service released-results history resolved from the authenticated subject, active tenant membership and a single active identity link.
- Staff-authorized student result-history and released-result-history routes with bounded cursor pagination and tenant-scoped resource access.
- Student released-results workspace and response contract tests exist in the frontend.

Relevant implementation:
- `services/api/src/academic/gradebook.service.ts`
- `services/api/src/academic/gradebook.controller.ts`
- `services/api/src/academic/gradebook.types.ts`
- `services/api/src/database/migrations/0025-gradebook-result-snapshots.ts`
- `services/api/src/database/migrations/0026-gradebook-result-releases.ts`
- `apps/web/src/StudentReleasedResultsWorkspace.tsx`
- `apps/web/src/student-released-results-lifecycle.test.mjs`

## Remaining acceptance

- Build the authoritative student academic-record view across programme/curriculum, enrollment, attendance, assessment, grade and credential domains.
- Add official transcript generation, signing, verification and reissue workflows in coordination with REC-005.
- Add complete record correction/amendment workflows with reason, approval, immutable before/after evidence and retention controls.
- Add authorized registrar workspaces for record search, history, holds, corrections and export; preserve student self-service separation.
- Verify all record reads/writes against the tenant context and role/attribute policies with cross-tenant negative tests.
- Add service/HTTP replica-set acceptance for student history, identity-link revocation, release supersession/revocation, cursor tampering, audit/outbox rollback and concurrent changes.
- Integrate institutional reporting and retention/privacy workflows.

This evidence justifies **In progress**, not Implemented or Verified. A released-results view is not yet a complete institutional academic-record management system.
