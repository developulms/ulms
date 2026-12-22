# MAD-001 — Platform and service health overview

**Status:** In progress on mainline after PR #976 and PR #989 — serving-API liveness/readiness checks plus aggregate health-snapshot policy; complete telemetry and dashboard acceptance remain open.

## Implemented increment

- Extends the existing authenticated Master Admin Dashboard; it does not create a second dashboard or alter MAC's control-plane responsibilities.
- The dashboard reads the public API liveness and readiness probes at `/health/live` and `/health/ready`.
- Strict client contracts accept only the documented exact response shapes: `{ status: "ok", service: "ulms-api" }` and `{ status: "ready", database: "connected", authentication: "configured" }`.
- Requests use `credentials: "omit"` and `cache: "no-store"`; no bearer token or tenant identifier is sent to these public probes.
- Liveness and readiness are presented separately. A readiness HTTP 503 is shown as unavailable; network failure or malformed response is unknown, never healthy.
- Sequence checks prevent stale requests from a previous refresh/session replacing the current state.

## Additional aggregate-policy increment — this branch

- Validates immutable health snapshots containing 1–100 unique components with bounded IDs, display labels and opaque source references.
- Requires canonical UTC generation/check timestamps and a 15–3,600 second freshness window.
- Supports bounded P95 latency, error-rate basis points and availability basis points.
- Rejects tenant/user identifiers, credential fields, URLs, arbitrary properties, duplicate IDs, accessor properties and symbol-backed fields.
- Converts stale component checks and stale snapshots to unknown; missing or stale telemetry is never treated as healthy.
- Computes a worst-case overall state and reconciled healthy/degraded/unavailable/unknown counts.

## Scope and interpretation

The serving-instance checks are merged in PR #976. The aggregate snapshot policy merged by PR #989 validates multi-component status and freshness but still does not collect telemetry or probe services.

This is a live readiness snapshot for the API instance serving the dashboard. It does not establish health of every API replica, background worker, queue, outbox, payment/library provider, hosting service or infrastructure dependency. It is not historical uptime, an SLI/SLO calculation, capacity forecast or incident management system. A successful response is not a production-readiness claim.

## Parallel OPS-003 input-hardening increment

The shared health-alert policy now rejects symbol keys, non-enumerable properties and accessor-backed fields on both rule and sample inputs, without invoking getters. This reduces ambiguity and prototype/input-shape attack surface. It does not add telemetry collection, alert persistence, notification delivery or incident lifecycle.

## Additional OPS-002 policy foundation

A separate privacy-safe metric-sample validator is now proposed in `services/api/src/observability/privacy-safe-metric-policy.ts`. It defines a bounded metric vocabulary, producer-service binding, finite dimension values, canonical observation windows and homogeneous batch validation. It does not collect or persist metrics and does not change the MAD-001 serving-health or aggregate-snapshot behavior.

## Remaining acceptance work

1. Complete OPS-002 telemetry ingestion/export with OpenTelemetry-compatible traces, metrics and privacy-safe aggregation.
2. Complete OPS-003 durable alert state, deduplication, routing, escalation, acknowledgement and recovery history.
3. Add service inventory and authenticated aggregate health across all API instances, workers, MongoDB, queues, outbox and provider adapters.
4. Integrate MAD-003 reliability observations and MAD-004 resource-capacity observations using source-attributed durable windows and governed SLO/threshold revisions.
5. Add historical trends, freshness indicators, alert drill-down and operational runbook links.
6. Add replica-set, failure-injection, load, browser E2E, accessibility and authorization-denial acceptance.
7. Prove that health data contains no tenant, learner, staff, financial or secret values and that stale/absent telemetry remains unknown.

MAD-001 remains partial and unaccepted until the complete platform health lifecycle and module-specific acceptance evidence pass.
