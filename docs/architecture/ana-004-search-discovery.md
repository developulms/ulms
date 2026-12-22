# ANA-004 — Cross-domain search and discovery architecture

## Trust model

Search is a derived index and discovery layer, never a source of truth or authorization system. Every query receives tenant and subject identity, allowed resource types and allowed classifications from trusted server-side IAM-004/PLT-001 context. User input cannot choose a tenant, subject, resource type outside that grant, classification, query DSL or unbounded pagination.

## Implemented policy boundary

The current pure policy in `services/api/src/analytics/cross-domain-search-policy.ts` defines four boundaries:

1. `buildCrossDomainSearchPlan` normalizes literal text, bounds pagination and date filters, restricts requested resource types to trusted context, forces tenant filtering and requires authorization before ranking and again during source hydration.
2. `createSearchIndexProjection` accepts only an explicit safe field set, binds the tenant to trusted publisher context, restricts resource types/classifications, validates opaque permission references and emits an immutable projection.
3. `decideSearchIndexEvent` prevents older or duplicate source versions from overwriting a newer projection, including delete events.
4. `validateSearchCandidates` rejects cross-tenant or unregistered candidates and marks every returned candidate as requiring fresh source authorization.

The index projection intentionally excludes raw personal records, confidential/restricted classifications, credentials, payment data and arbitrary source fields. Query text is treated as literal text; adapters must use parameterized search APIs rather than interpolate text into a search DSL.

## Required production topology

- Domain publishers emit versioned projection events through a transactional outbox.
- An idempotent worker validates the event, resolves tenant context, applies field/classification allowlists and updates or tombstones the derived index.
- A query gateway evaluates IAM-004 and applies tenant/resource/classification constraints before ranking and pagination.
- Result hydration re-fetches the source record and re-authorizes it with IAM-004 before showing snippets or opening a result.
- ACL changes, tenant suspension, deletion, legal restrictions and source-version changes trigger durable tombstone/update events.
- Rebuilds are repeatable, tenant-scoped and use current source authorization/classification rules.

## Non-goals of the current increment

No search backend, index schema, worker, outbox integration, REST route, React workspace, ranking/facets/autocomplete, embeddings, persistence, source hydration, IAM-004 adapter or production SLO is implemented by the pure policy. The policy must not be presented as a working cross-domain search service.

## Production acceptance

- Replica-set integration tests prove outbox/index atomicity, idempotency, source-version ordering, tombstones and replay.
- Cross-tenant tests cover hits, facets, autocomplete, counts, snippets and timing-sensitive fallbacks.
- IAM-004 tests prove record-level authorization before ranking and during source hydration.
- Permission revocation, tenant suspension and deletion meet a documented freshness objective.
- Search backend uses pre-filtering; post-filtering a small top-k list is not accepted.
- Search telemetry is privacy-minimized and does not store raw queries containing personal data.
- Browser journeys cover accessible search, filters, empty/denied states, stale-index recovery and keyboard interaction under WCAG 2.2.
