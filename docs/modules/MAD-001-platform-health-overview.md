# MAD-001 — Platform and service health overview

**Status:** In progress on mainline after PR #976 — live liveness/readiness checks for the serving API instance only.

## Implemented increment

- Extends the existing authenticated Master Admin Dashboard; it does not create a second dashboard or alter MAC's control-plane responsibilities.
- The dashboard reads the public API liveness and readiness probes at `/health/live` and `/health/ready`.
- Strict client contracts accept only the documented exact response shapes: `{ status: "ok", service: "ulms-api" }` and `{ status: "ready", database: "connected", authentication: "configured" }`.
- Requests use `credentials: "omit"` and `cache: "no-store"`; no bearer token or tenant identifier is sent to these public probes.
- Liveness and readiness are presented separately. A readiness HTTP 503 is shown as unavailable; network failure or malformed response is unknown, never healthy.
- Sequence checks prevent stale requests from a previous refresh/session replacing the current state.

## Scope and interpretation

The serving-instance checks are merged in PR #976. The aggregate snapshot policy proposed in a separate follow-up is not yet mainline; when merged, it will validate multi-component status and freshness but will still not collect telemetry or probe services.

This is a live readiness snapshot for the API instance serving the dashboard. It does not establish health of every API replica, background worker, queue, outbox, payment/library provider, hosting service or infrastructure dependency. It is not historical uptime, an SLI/SLO calculation, capacity forecast or incident management system. A successful response is not a production-readiness claim.

## Remaining acceptance work

1. Complete OPS-002 telemetry ingestion/export with OpenTelemetry-compatible traces, metrics and privacy-safe aggregation.
2. Complete OPS-003 durable alert state, deduplication, routing, escalation, acknowledgement and recovery history.
3. Add service inventory and authenticated aggregate health across all API instances, workers, MongoDB, queues, outbox and provider adapters.
4. Integrate MAD-003 reliability observations and MAD-004 resource-capacity observations using source-attributed durable windows and governed SLO/threshold revisions.
5. Add historical trends, freshness indicators, alert drill-down and operational runbook links.
6. Add replica-set, failure-injection, load, browser E2E, accessibility and authorization-denial acceptance.
7. Prove that health data contains no tenant, learner, staff, financial or secret values and that stale/absent telemetry remains unknown.

MAD-001 remains partial and unaccepted until the complete platform health lifecycle and module-specific acceptance evidence pass.
