# MAD-005 — Financial metrics and operational alerts

**Status:** In progress — deterministic aggregate-metric policy foundation only.

## Implemented foundation

- Evaluates already-aggregated, source-attributed financial operations observations.
- Supports overdue receivables in integer currency minor units, failed-payment ratios, pending refund counts and reconciliation exception counts.
- Requires a source metric identifier and explicit unit; monetary observations require a three-letter currency code.
- Enforces bounded values, safe integer monetary/count quantities, canonical ISO timestamps, bounded measurement windows, sample counts and warning/critical thresholds.
- Returns healthy, warning, critical or unknown with explicit reason codes.
- Stale or insufficient-sample observations remain unknown, never healthy.
- Returns immutable evaluation data and does not mutate financial records, post money, approve refunds or reconcile ledgers.
- Includes focused tests for thresholds, units, currency, stale telemetry, sample sufficiency and invalid inputs.

## Not yet implemented

- Authenticated tenant-scoped financial metric collection from authoritative fee, ledger, payment, refund and reconciliation services.
- Currency-aware aggregation and reporting rules across institution, tenant and platform scopes.
- Durable metric history, rollups, trend calculation and retention.
- MAC-governed metric definitions, thresholds, access policy and version history.
- MAD financial dashboards, filters, charts, drill-downs and alert acknowledgement.
- Durable alert lifecycle, deduplication, escalation, notification delivery and incident linkage.
- Audit/outbox coverage, replica-set integration, cross-tenant negative tests, browser/accessibility and load acceptance.

## Semantics and safety

This policy evaluates one trusted aggregate observation. It does not retrieve individual student/financial records, infer missing values, combine currencies, create accounting entries or determine institutional financial decisions. Callers must obtain data through authorized tenant-scoped services and must not expose personally identifiable financial data in aggregate dashboard telemetry.

Thresholds in tests are examples, not production defaults. Financial metrics must retain currency and unit semantics; values in different currencies must never be added together.

## Acceptance gate

MAD-005 remains in progress until authenticated source ingestion, durable currency-aware aggregation, MAC-governed definitions, MAD dashboards, alert delivery/acknowledgement, audit/outbox, tenant-isolation and replica-set/browser/load acceptance are complete.
