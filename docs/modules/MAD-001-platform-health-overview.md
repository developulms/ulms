# MAD-001 — Platform and service health overview

**Status:** In progress — PR #976 serving-API liveness/readiness checks are merged; this branch adds a pure aggregate health-snapshot policy and focused tests.

## Merged mainline increment — PR #976

- Extends the existing authenticated Master Admin Dashboard; it does not create a second dashboard or alter MAC's control-plane responsibilities.
- The dashboard reads the public API liveness and readiness probes at /health/live and /health/ready.
- Strict client contracts accept only the documented exact response shapes: { status: "ok", service: "ulms-api" } and { status: "ready", database: "connected", authentication: "configured" }.
- Requests use credentials omit and cache no-store; no bearer token or tenant identifier is sent to these public probes.
- Liveness and readiness are presented separately. A readiness HTTP 503 is unavailable; network failure or malformed response is unknown, never healthy.
- Sequence checks prevent stale requests from a previous refresh/session replacing the current state.

## Additional aggregate-policy increment — this branch

- Validates immutable health snapshots containing 1–100 unique components with bounded IDs, display labels and opaque source references.
- Requires canonical UTC generation/check timestamps and a 15–3,600 second freshness window.
- Supports bounded P95 latency, error-rate basis points and availability basis points.
- Rejects tenant/user identifiers, credential fields, URLs, arbitrary properties, duplicate IDs, accessor properties and symbol-backed fields.
- Converts stale component checks and stale snapshots to unknown; missing or stale telemetry is never treated as healthy.
- Computes a worst-case overall state and reconciled healthy/degraded/unavailable/unknown counts.
- Adds negative tests for malformed timestamps, stale/future data, invalid metrics, duplicate IDs, sparse arrays and unsafe properties.

## Scope and interpretation

The live checks cover only the API instance reached by the dashboard. The aggregate policy validates already-collected observations but does not collect probes, query MongoDB/Atlas, read deployment status, or provide a live fleet-wide view. Neither increment establishes health of every API replica, background worker, queue, outbox, payment/library provider, hosting service or infrastructure dependency. This is not historical uptime, a capacity forecast or an incident-management system.

## Remaining acceptance work

1. Complete OPS-002 telemetry ingestion/export with OpenTelemetry-compatible traces, metrics and privacy-safe aggregation.
2. Complete OPS-003 live dependency probes, durable alert state, deduplication, routing, escalation, acknowledgement and recovery history.
3. Add authenticated aggregate health across all API instances, workers, MongoDB, queues, outbox and provider adapters.
4. Integrate MAD-003 reliability observations and MAD-004 resource-capacity observations using source-attributed durable windows and governed SLO/threshold revisions.
5. Add historical trends, freshness indicators, alert drill-down and operational runbook links.
6. Add replica-set, failure-injection, load, browser E2E, accessibility and authorization-denial acceptance.
7. Prove that health data contains no tenant, learner, staff, financial or secret values and that stale/absent telemetry remains unknown.

MAD-001 remains partial and unaccepted until the complete platform health lifecycle and module-specific acceptance evidence pass.
