# MAD-004 — Resource utilization and capacity view

**Status:** In progress — deterministic source-attributed capacity evaluation policy foundation only.

## Implemented foundation

- Validates canonical resource and source-metric identifiers.
- Supports typed units for compute, memory, storage, database connections and queue depth.
- Validates positive capacity, bounded usage, canonical observation timestamps, bounded windows and sample counts.
- Evaluates explicit warning/critical utilization thresholds.
- Returns healthy, warning, critical or unknown with utilization, headroom, source metric identity and freshness/sample-size reason.
- Treats stale or insufficient telemetry as unknown; over-capacity is critical and exposes negative headroom.
- Includes focused tests for normal, warning, critical, over-capacity, stale, insufficient-sample, unit mismatch and invalid input cases.

## Not yet implemented

- Authenticated telemetry ingestion from API services, workers, MongoDB, queues, hosting providers and infrastructure agents.
- Durable time-series observations, rollups, trend calculation, retention and source provenance storage.
- Versioned resource inventory and capacity thresholds governed through MAC.
- Resource-level tenant/platform scope, permissioned query API, aggregation limits and privacy controls.
- MAD resource utilization workspace, charts, filtering, capacity forecasting and alert acknowledgement.
- Audit/outbox, alert routing, incident integration and notifications.
- Replica-set, tenant-isolation, load, accessibility, browser and live infrastructure acceptance.

## Semantics

This policy evaluates a single already-aggregated observation. It does not collect telemetry, calculate trends, forecast capacity or infer missing values. The pure evaluator is not yet wired into the authenticated MAD overview service or a public API, so no dashboard currently displays these policy results. Units must match the declared resource type. A stale or low-sample observation is unknown, never healthy. Threshold values in tests are examples and are not production defaults.

## Acceptance gate

MAD-004 remains in progress until source telemetry is authenticated and traceable, durable observations and trends are queryable, MAC-governed capacity policies are versioned, MAD renders authoritative metrics and alerts, and exact-head replica-set, tenant/security, load and browser tests pass.
