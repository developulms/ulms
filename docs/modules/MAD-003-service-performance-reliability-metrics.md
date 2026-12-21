# MAD-003 — Service performance and reliability metrics

**Status:** In progress — deterministic SLI/SLO evaluation policy only; telemetry ingestion and production service dashboards are not yet accepted.

## Implemented foundation

- Validates canonical service IDs, bounded request counters, reconciled success/failure totals and p95 latency.
- Requires a bounded observation window and canonical timestamps.
- Evaluates explicit availability, error-rate and p95 latency objectives.
- Returns `healthy`, `degraded` or `unknown`; stale and low-sample observations cannot be reported healthy.
- Rejects malformed, future-dated, overlong and non-reconciling observations.
- Includes focused tests for healthy/degraded/unknown outcomes and negative boundaries.

## Not yet implemented

- Authenticated telemetry ingestion from API gateways, NestJS services, workers, MongoDB and infrastructure.
- Durable time-series/rollup storage, retention, tenant/platform aggregation rules and index/TTL strategy.
- Service inventory, SLO registry/versioning and operator configuration through MAC.
- Percentile computation from source histograms/sketches; this policy accepts an already-computed p95.
- MAD authenticated service performance workspace, charts, filtering, alert acknowledgement and drill-down.
- Alert routing, notification integrations, incident lifecycle and audit/outbox.
- Real replica-set, load, telemetry freshness, tenant isolation, accessibility and browser acceptance.

## Semantics

Metrics are window-bounded and source-attributed. Availability is successful requests divided by total requests; error rate is failed requests divided by total requests. A missing/no-traffic observation is not interpreted as 100% availability. Stale or insufficient samples return unknown. SLO thresholds must be explicitly configured and versioned by the future registry; sample defaults in tests are examples, not production commitments.

## Acceptance gate

MAD-003 is not complete until source telemetry is ingested with service identity and trustworthy timestamps, durable bounded rollups are queryable, SLO definitions are versioned and governed, MAD presents the authoritative measures and alert state, and replica-set, tenant/security, load and browser tests pass.
