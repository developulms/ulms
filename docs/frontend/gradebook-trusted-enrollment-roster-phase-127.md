# Gradebook trusted enrollment roster — Phase 127

## Delivered scope

- Added `GET /academic/gradebook/offerings/:courseOfferingId/enrollments`.
- Requires the distinct `academic.gradebook.roster.read` permission against an active course offering in the current tenant.
- Queries only active `enrollment` registry references whose parent is the requested `course_offering`; tenant scope is injected by `TenantMongoCollectionFactory`.
- Returns only enrollment identifiers. Student names, numbers, account identities and other personal data are not inferred or projected.
- Reads the bounded roster and appends an actor-attributed `academic.gradebook.roster.read` outbox event in the same MongoDB transaction.
- Uses a 200-enrollment bound and fails closed if a 201st record is detected; it never silently returns a partial roster.
- Added frontend response validation that rejects duplicate/malformed identifiers and any additional identity-bearing fields.
- Connected the Gradebook Roster tab to the endpoint with loading, denied, malformed-response, unavailable, empty and success states.
- Keeps student identity projection, score entry, moderation, grading schemes and result workflows explicitly pending.

## Verification coverage added

- API service tests cover tenant-scoped parent offering filter, transaction session propagation, separate authorization, safe response projection, outbox audit event, over-limit rejection and inactive/foreign offering denial.
- Frontend contract tests cover valid empty/non-empty lists, duplicate IDs, malformed IDs, oversized responses and rejection of extra identity fields.
- Gradebook tab tests distinguish the now-connected roster read from the still-pending score-entry and later workflows.

## Privacy and consistency boundary

The roster is a read of registered enrollment references, not an enrollment lifecycle engine. The current platform still lacks an authoritative enrollment write service and the lifecycle coordination protocol identified in recovered Phase 87. Do not treat this read as proof that withdrawals, transfers or suspensions are serialized with Gradebook score/submission operations.

The current registry stores only a parent reference for enrollment. A separately authorized student identity projection requires an explicit, trusted enrollment-to-student link and a strict schema migration; the API does not guess identity from enrollment IDs.

## Status

This phase connects roster discovery only. It does not complete the Gradebook module, score entry, identity projection, moderation, grading schemes, results, snapshots or releases. The canonical 91-module catalogue and module completion counts are unchanged.
