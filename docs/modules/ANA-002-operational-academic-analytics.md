# ANA-002 — Operational and academic analytics

## Implemented increment

Adds a governed metric-definition policy. Definitions have stable IDs and semantic versions, explicit domain/source references, approved aggregation, a required time field, bounded query windows, freshness objectives, safe dimension allowlists and lifecycle state.

The policy rejects sensitive person-identifying dimensions (including email, phone, address, birth, name, credentials and student/staff identifiers). Platform-wide aggregate visibility requires a minimum cohort size of ten. Returned definitions and dimension lists are immutable.

## Governance and privacy boundary

The policy is metadata validation, not a query engine or access-control system. Consumers must still enforce tenant context, record-level authorization, source permissions and minimum-cohort suppression on actual query results. A cohort threshold in a definition is not proof that a query result cannot be re-identified; disclosure review and complementary suppression remain necessary.

## Acceptance still outstanding

- Integrate metric definitions with ANA-001 reporting registry and MAD operational dashboards.
- Implement authorized tenant-aware query execution with strict time-window and dimension enforcement.
- Add source adapters, reproducible aggregation semantics and lineage/provenance records.
- Add minimum-cohort and complementary-suppression controls at query result time.
- Add versioned persistence, indexes, audit/outbox and privileged publication workflow.
- Add replica-set tenant-isolation, query-bound, re-identification and freshness acceptance tests.
- Deliver operational/academic analytics workspaces, scheduled snapshots and alerting.

ANA-002 remains **In progress**, not complete. This increment validates metric metadata only; it does not run queries, publish dashboards or authorize data access.
