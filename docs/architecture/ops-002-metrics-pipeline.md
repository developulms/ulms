# OPS-002 — Privacy-safe metric ingestion architecture

## Implemented policy boundary

`services/api/src/observability/privacy-safe-metric-policy.ts` defines a finite metric registry and validates each sample against:
- registered metric name, unit, value range and producer service;
- bounded environment/service identifiers;
- finite low-cardinality dimensions;
- opaque source provenance;
- canonical UTC observation windows and bounded recency;
- strict enumerable data-only objects and homogeneous duplicate-free batches.

The policy rejects arbitrary labels and identity/tenant/secret fields. It is not an ingestion or export implementation.

## Required production topology

1. Instrument API, worker, outbox, MongoDB and provider adapters using OpenTelemetry SDKs and semantic conventions.
2. Emit service-owned metric points to a deployment-managed collector using authenticated OTLP transport.
3. Validate registry, producer identity, environment, dimension allowlists and timestamps at the ingestion boundary.
4. Apply sampling, aggregation, cardinality budgets, retention and access control before storage.
5. Persist durable time-series data or export to a governed observability backend; define retry, backpressure and shutdown-flush behavior.
6. Feed MAD-001/MAD-003/MAD-004 and OPS-003 only from source-attributed, freshness-aware, privacy-minimized windows.
7. Keep tenant-level analytics separate from platform telemetry and require explicit authorization for any tenant-scoped operational view.

## Production acceptance

- End-to-end OTLP trace/metric/log propagation across HTTP, MongoDB, workers and outbound providers.
- Replica-set and collector tests for backpressure, duplicate delivery, retry, dropped batches and shutdown.
- Cardinality budgets and adversarial tests for PII/secret/tenant labels, arbitrary dimensions and metric spoofing.
- Retention, deletion, access control, sampling and incident-investigation controls.
- MAD dashboards show freshness and unknown states for absent/stale telemetry; they never infer healthy from missing data.
- Browser, authorization and accessibility acceptance for platform operators.

## Explicit non-claims

No runtime instrumentation beyond the existing HTTP structured-event interceptor, OTLP exporter, collector, time-series store, ingestion endpoint, durable metric history, alerting integration or dashboard data source is included in this policy increment.
