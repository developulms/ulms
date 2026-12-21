# ANA-001 — Institutional reporting framework

## Implemented increment

Adds a deterministic report-definition policy for institutional reporting metadata. It validates stable report IDs and semantic versions, domain/source references, required permission identifiers, bounded column definitions, safe field paths, non-sensitive dimensions, query windows, row limits, visibility, minimum cohort sizes and lifecycle state.

The policy rejects person-identifying fields and dimensions, requires at least ten records as the declared minimum cohort size for platform aggregate reports, and prevents confidential columns from being exposed in platform aggregate definitions. Returned definitions and nested arrays are immutable.

## Security and privacy boundary

This is metadata validation only. It does not execute a report, grant permissions, prove tenant isolation, suppress small result groups, prevent inference from combined reports, persist definitions, schedule exports or deliver files. Every report executor must derive tenant scope from verified server identity, enforce record-level authorization and data classification at query time, apply minimum-cohort and complementary suppression to actual results, audit access, and enforce bounded query cost.

A declared cohort threshold is not proof against re-identification. Disclosure review and complementary suppression remain required.

## Acceptance still outstanding

- Persist versioned report definitions in MongoDB Native with strict validators, tenant/platform scope, indexes and migration coverage.
- Add authenticated create/update/approve/retire APIs with RBAC/ABAC, trusted tenant context, independent approval where required, audit and transactional outbox.
- Implement authorized report execution, source adapters, deterministic aggregation, lineage/provenance and query cost controls.
- Enforce record-level permission checks, tenant isolation, minimum-cohort suppression and inference-risk controls on actual query results.
- Integrate metric definitions from ANA-002 and operational indicators from MAD.
- Deliver report catalogue, builder, preview, export and scheduled delivery frontend journeys with accessible responsive browser E2E.
- Run replica-set, concurrency, cross-tenant negative, privacy and query-bound acceptance tests.

ANA-001 remains **In progress**, not complete. This increment validates report metadata only; it does not run queries, publish reports or authorize data access.
