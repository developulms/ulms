# OPS-002 — Centralized logs, metrics and traces

## Implemented increment — privacy-safe HTTP telemetry foundation

The API now has a global HTTP interceptor that emits one structured completion event for each HTTP handler. The event uses the server-generated request correlation ID, an optional validated W3C Trace Context trace ID, the HTTP method, the registered route template, response status, bounded duration and outcome.

The record is created through a strict field allowlist. It deliberately excludes request/response bodies, query strings, cookies, authorization headers, IP addresses, user identifiers, tenant identifiers and exception messages. Dynamic route values are not logged; only the router's registered route template is accepted. Invalid trace context and route metadata fail closed to an absent trace ID or the `unmatched` route label.

## Security and operational boundaries

- This increment is structured request logging, not a complete OpenTelemetry deployment.
- A trace ID is correlation metadata only; it is not identity or authorization evidence.
- No tenant or subject identifiers are emitted in this platform-level event.
- Logs must be shipped through a deployment-managed collector with access controls, retention and redaction policy; this code does not configure a remote log backend.
- The interceptor does not record database queries, outbound calls, queue spans, business events or custom metrics.
- Log transport failures, sampling, trace/span propagation, service resource attributes, metric aggregation and alerting remain operational acceptance work.

## Additional privacy-safe metric sample policy increment

A pure policy in `services/api/src/observability/privacy-safe-metric-policy.ts` validates bounded platform metric samples before a future ingestion adapter persists or exports them:

- Uses a fixed metric registry with exact units, numeric ranges and registered producer-service identity.
- Restricts environments, service IDs, metric names and dimensions to finite allowlists; rejects arbitrary/high-cardinality labels.
- Rejects tenant, subject, learner, staff, email, URL, credential and arbitrary fields through strict object-shape validation.
- Requires opaque source references, canonical UTC observation windows, recent timestamps and bounded windows.
- Validates homogeneous batches of at most 500 samples, rejecting duplicates, mixed services/environments, sparse arrays and accessor-backed values without invoking getters.
- Returns immutable metadata-only sample projections; no raw request, business payload or identity data is accepted.

This is a validation boundary only. It does not instrument the runtime, receive telemetry, persist samples, export OTLP, aggregate time series, create alerts or populate MAD dashboards.

## Acceptance still outstanding

1. OpenTelemetry SDK/provider and standards-compliant trace/span propagation across HTTP, MongoDB, workers and outbound integrations.
2. Centralized collector/exporter configuration for development, preview and production without embedding credentials in the repository.
3. Privacy-safe service, dependency and domain metrics with tenant-aware aggregation boundaries and bounded cardinality.
4. Readiness/liveness and dependency telemetry integrated with OPS-003 and MAD-001/MAD-003.
5. Log retention, access control, deletion, incident investigation and secret/PII redaction verification.
6. Sampling, exporter backpressure, shutdown flushing and transport failure tests.
7. Replica-set and browser acceptance proving observability cannot leak tenant, learner, staff or financial data.

OPS-002 remains **In progress**, not complete. This increment establishes the global HTTP structured-event boundary only.
