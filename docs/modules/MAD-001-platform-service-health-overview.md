# MAD-001 — Platform and service health overview

**Status:** In progress — immutable platform health snapshot policy and focused tests only.

## Implemented foundation

- Validates a bounded, immutable platform health snapshot with 1–100 uniquely identified components.
- Requires canonical UTC generation/check timestamps and an explicit 15–3,600 second freshness window.
- Validates component identity, display label, health state and opaque source reference.
- Supports bounded P95 latency, error-rate basis points and availability basis points.
- Rejects tenant/user identifiers, credential fields, URLs, arbitrary properties, duplicate IDs, accessors and symbol-backed fields.
- Converts stale component checks and stale snapshots to unknown; no missing or stale telemetry is treated as healthy.
- Computes a worst-case overall state and reconciled healthy/degraded/unavailable/unknown component counts.
- Includes negative tests for malformed timestamps, stale data, future data, invalid metrics, duplicate IDs, sparse arrays and unsafe properties.

## Not yet implemented

- OPS-002 telemetry ingestion from API, workers, MongoDB and infrastructure, with durable history and source provenance.
- OPS-003 live dependency probes, health-check scheduling, alert lifecycle and escalation.
- Authenticated platform operator endpoint with IAM-005 grant, fresh MFA, audit/outbox and bounded access controls.
- Service inventory and ownership registry, region/environment segmentation and historical trend retention.
- MAD health cards, accessible status indicators, filters, drill-downs, incident annotations and live refresh.
- Replica-set integration, synthetic failure injection, tenant/security isolation, browser and load acceptance.

## Semantics and safety

The policy validates already-collected aggregate observations. It does not probe dependencies, read tenant records, claim live service availability, emit alerts or execute platform changes. Source references are opaque identifiers only, never URLs, tokens or secrets. Unknown is a first-class status and must not be presented as healthy.

## Acceptance gate

MAD-001 remains unaccepted until trusted probes and telemetry are ingested, authenticated platform access and audit are wired, the dashboard shows authoritative state with freshness/provenance, alerts and history are operational, and replica-set, security, synthetic-failure, browser/accessibility and load tests pass.
