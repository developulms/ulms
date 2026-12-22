# OPS-003 — Health checks and alert management

**Status:** In progress — deterministic alert-policy foundation only.

## Existing health-check foundation

The API exposes separate liveness and readiness endpoints. Liveness remains independent of downstream dependencies; readiness checks MongoDB availability and trusted authentication-provider configuration. Focused API tests cover database failure, missing authentication configuration, successful readiness and liveness independence.

## Newly implemented policy foundation

- Versioned, immutable alert rules with bounded identifiers, metric names, comparators, thresholds, severity and duration.
- Approved metric vocabulary for dependency availability, HTTP error rate/latency, worker queue lag, outbox backlog and MongoDB selection failures.
- Deterministic pending/firing/resolved evaluation using an explicitly supplied breach-start timestamp.
- Stable fingerprints for deduplication by rule, service and dependency.
- Rejects arbitrary labels, tenant/user identifiers, unsafe metric values and invalid timestamps.
- Strictly accepts only approved enumerable data properties: symbol keys, non-enumerable properties and accessor-backed getters are rejected without invoking getters.
- Adversarial regression tests cover symbol, hidden and getter-backed fields on both rules and samples.

## Remaining acceptance work

- Durable alert-state store, deduplication, cooldown, flapping suppression and recovery history.
- Real metrics collection and instrumentation for API, MongoDB, workers, outbox and provider adapters.
- Notification routing, escalation, acknowledgement, silencing and maintenance windows.
- Tenant-safe but platform-authorized alert visibility, audit history and retention policy.
- MAD dashboard integration, operational runbooks and alert ownership.
- Replica-set, outage simulation, alert delivery and restore/incident acceptance.

This policy does not collect metrics, persist alert state, send notifications or establish that a service is healthy. This increment hardens input parsing only; the durable alert lifecycle remains outstanding. OPS-003 remains partial until the operational lifecycle is integrated and verified.
