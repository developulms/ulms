# ANA-004 — Cross-domain search and discovery

**Status:** In progress on this proposal branch; not merged or accepted. A pure tenant/authorization-bound query and index-projection policy with source-version ordering is implemented and tested; no search engine, ingestion worker, API endpoint or frontend is yet wired.

## Purpose and dependency boundary

Provide discovery across approved ULMS domains without weakening tenant isolation or record-level authorization. Search is a derived discovery index, never a new source of truth or an alternate authorization system.

**Dependencies**
- **IAM-004 — Authorization policy evaluation:** trusted principal, tenant context, RBAC/ABAC and record-level access decisions.
- **PLT-001 — Tenant/platform foundations:** immutable tenant context, stable resource identity, tenant isolation and lifecycle events.

The same authorization predicates that protect source records must govern candidate retrieval and result hydration.

## Proposed architecture

1. **Domain publishers:** approved modules emit versioned index-projection events containing stable resource ID, tenant ID, resource type, safe title/summary fields, classification, source version, timestamps and an opaque permission reference.
2. **Index pipeline:** idempotent consumers validate event schema, enforce tenant context, apply field allowlists, normalize content and update/delete derived index documents.
3. **Query gateway:** authenticates the user, resolves immutable tenant context, evaluates IAM-004 policy and applies tenant/resource/field constraints before ranking and returning results.
4. **Result hydration:** re-fetches source records or revalidates the opaque permission reference before exposing snippets or metadata. The index itself never authorizes access.
5. **Lifecycle synchronization:** ACL changes, tenant suspension, record deletion, legal restrictions and source-version changes trigger index update or tombstone events. Rebuilds are repeatable and tenant-scoped.

Lexical, faceted and semantic retrieval may be combined, but authorization filters must be applied before candidate ranking wherever the search engine supports pre-filtering. Post-filtering a small top-k list is not sufficient: unauthorized candidates can displace authorized results and leak ranking or existence signals.

## Index document boundary

Allowed fields should be explicit per resource type. A minimal projection can include:
- tenant ID;
- stable resource type and opaque resource ID;
- source version and last-indexed timestamp;
- approved title and short safe description;
- approved keywords/tags and public-to-tenant facets;
- classification and opaque authorization reference;
- optional embedding reference/vector generated only from approved content.

Do not index passwords, secrets, authentication tokens, raw payment data, unrestricted personal records, confidential notes, unapproved message bodies or fields excluded by the source domain's classification policy. Embeddings derived from personal or confidential content remain sensitive derived data and require the same access, retention and deletion controls.

## Query and ranking requirements

- Apply tenant and authorization constraints at retrieval time, not only in the UI.
- Support lexical, faceted and semantic/hybrid ranking behind one policy-enforced query gateway.
- Use bounded query length, filters, page size, result count, latency budget, rate limits and concurrency limits.
- Treat user-supplied query text as untrusted input; do not allow it to alter database filters or search DSL structure.
- Return stable opaque resource references, safe snippets and provenance; hydrate and re-authorize before opening the source record.
- Avoid exposing whether a hidden record exists through result counts, facets, timing or autocomplete.
- Do not log raw queries when they may contain personal data; use privacy-minimized telemetry.
- Enforce per-tenant indexing quotas and prevent one tenant's workload from degrading another tenant's service.

## Data lifecycle and failure handling

- Index updates are idempotent and source-version ordered; older events cannot overwrite newer projections.
- Deletion and permission-revocation events create tombstones and remove stale indexed content.
- Failed indexing is observable and replayable from durable events; dead-letter handling must not silently drop tenant or ACL changes.
- Rebuilds must use the current authorization/classification projection and remain bounded by tenant.
- Search unavailability must fail closed for access checks; never fall back to an unfiltered collection scan.
- Keep source provenance, index version, policy decision reference and query correlation for audit without copying sensitive source content into logs.

## Acceptance gates

1. Cross-tenant tests prove that tenant A cannot discover tenant B records through hits, facets, autocomplete, counts, snippets or timing-sensitive fallbacks.
2. Record-level IAM-004 tests prove that unauthorized records never appear, even if stale or incorrectly indexed.
3. Permission changes, tenant suspension and deletion events remove or hide results within a documented freshness objective.
4. Source-version ordering, duplicate events, retries, replay and full rebuilds are deterministic and idempotent.
5. Lexical, faceted and semantic/hybrid queries share the same authorization boundary and bounded query budgets.
6. Sensitive fields and embeddings are excluded or protected according to source classification and retention policy.
7. Replica-set integration tests prove durable event/index synchronization and recovery from partial failures.
8. Browser tests cover search, facets, empty states, denied results, stale-index recovery and accessible keyboard navigation.
9. WCAG 2.2 checks cover result lists, filters, autocomplete and status feedback.

## Implemented first policy slice

- Builds bounded literal search plans from trusted tenant and IAM context; caller-supplied tenant/subject IDs are rejected.
- Restricts resource types and classifications to server-supplied trusted context and caps query length, pagination, filters and date windows.
- Requires tenant filtering and authorization pre-filtering before ranking, disallows unfiltered fallback and requires source-record reauthorization during result hydration.
- Creates immutable minimal tenant-bound index projections with safe title/summary/keyword fields, classification, source version and opaque permission reference; extra or sensitive fields are rejected.
- Rejects cross-tenant candidates and requires source authorization before a result is opened.
- Applies source-version ordering so stale and duplicate events cannot overwrite a newer projection.
- Regression tests cover tenant/resource escalation, unsafe filters, sparse/accessor arrays, restricted classifications, invalid permission references, stale events and candidate reauthorization.

## Not yet implemented

- No Atlas Search/OpenSearch/Elasticsearch index, index mapping, vector store, ingestion worker, outbox consumer, API route, UI, autocomplete, facets, ranking, source hydration or IAM-004 service integration exists in this increment.
- No durable event replay, tombstone propagation, ACL-change/deletion freshness objective, search telemetry, per-tenant quotas, load testing or browser accessibility acceptance exists.
- The policy's trusted context and registered resource types must be populated by server-side IAM-004 and PLT-001 services; the pure policy is not itself an authorization service.

## Architecture reference\n\nSee [ANA-004 search/discovery architecture](../architecture/ana-004-search-discovery.md) for the trust model, production topology, non-goals and acceptance gates.\n\n## Implementation sequence

1. Finalize IAM-004 policy hooks and PLT-001 tenant/resource identity and lifecycle events.
2. Define per-domain index projections and classification/field allowlists.
3. Add pure query-policy and index-projection validators with negative tests. The first policy slice is now implemented in `services/api/src/analytics/cross-domain-search-policy.ts`.
4. Select lexical/faceted/semantic engine based on deployment and data-governance requirements; require tenant pre-filter support.
5. Add durable event consumers, tombstones, replay and tenant-scoped rebuild tooling.
6. Add policy-enforced search API and result hydration/re-authorization.
7. Add accessible discovery workspace and cross-tenant/record-level browser acceptance.

## Research references

- 1EdTech Edu-API: https://www.1edtech.org/standards/edu-api
- GDPR principles: https://commission.europa.eu/law/law-topic/data-protection/information-business-and-organisations/principles-gdpr_en
- MongoDB schema validation: https://www.mongodb.com/docs/manual/core/schema-validation/
- MongoDB index properties: https://www.mongodb.com/docs/manual/core/indexes/index-properties/
- WCAG 2.2: https://www.w3.org/TR/WCAG22/
