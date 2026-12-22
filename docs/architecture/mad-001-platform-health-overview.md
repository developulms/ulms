# MAD-001 architecture — serving API health snapshot

## Request flow

The existing authenticated MAD overview remains the page entry point and is protected by the current platform-admin grant, fresh MFA step-up and integrity-protected audit. In parallel, the browser reads two existing public probes:

- `GET /health/live`: process liveness, independent of downstream dependencies.
- `GET /health/ready`: MongoDB connectivity and trusted authentication-provider configuration.

The dashboard does not forward the platform-admin bearer token to either probe. Both requests are no-store and omit credentials. The frontend validates exact key sets and expected service identifiers before rendering a positive state.

## State model

- Liveness: healthy only for the exact `status=ok, service=ulms-api` response; otherwise unknown.
- Readiness: ready only for the exact `status=ready, database=connected, authentication=configured` response; HTTP 503 is unavailable; network errors and malformed bodies are unknown.
- Request sequence guards discard responses from stale refresh/session cycles.

## Trust boundaries and limitations

The probes report only the instance reached by the current API base URL. They do not prove fleet-wide health, background-worker status, queue/outbox health, third-party provider health, historical SLOs, capacity, or incident state. Do not label the dashboard as global/cluster health until OPS-002 telemetry collection and OPS-003 durable health/alert aggregation are integrated.

The readiness probe is public by existing API design; its response is limited to generic readiness state and does not include credentials, tenant IDs, database names, hostnames or internal error details. The dashboard renders only after the platform-admin overview is authorized.


## Aggregate snapshot policy — current follow-up branch

The platform health snapshot policy validates a bounded set of already-collected component observations. It accepts explicit component status, canonical UTC check time, opaque source reference and optional P95 latency/error-rate/availability metrics. It derives freshness relative to the snapshot generation time and configured staleness window; stale observations or stale snapshots become unknown. The aggregate status is the worst effective component status and includes reconciled component counts.

This policy is not a probe runner or telemetry store. It must only receive observations from trusted OPS-002/OPS-003 collection paths. Until those paths are implemented, the policy must not be presented as live cluster health. Tenant identifiers, user identifiers, credentials, URLs and arbitrary fields are rejected at the policy boundary.
