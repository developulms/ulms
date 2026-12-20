# MAD-002 — Tenant activity and onboarding visibility

**Status:** In progress — aggregate tenant lifecycle visibility increment.

## Implemented in this increment

- Extends the existing authenticated MAD overview rather than creating a parallel dashboard endpoint.
- Reads bounded tenant-registry counts for total, provisioning, active, suspended and archived tenants.
- Reads tenants created during the preceding 24 hours.
- Reads the count of tenant activity events recorded during the preceding 24 hours.
- Reuses the existing OutboxWriter behavior: a tenant activity event is inserted in the same MongoDB transaction as its outbox event, using the trusted tenant and subject context. Migration 0039 is already registered.
- Reuses the existing verified platform-admin principal, recent MFA step-up, active `audit.read` grant, transaction and integrity-protected audit record.
- Keeps the dashboard aggregate-only; no tenant names, identifiers, event payloads or personal data are exposed.
- Validates status subtotals against total tenants and rejects inconsistent or out-of-bound metrics.
- Adds typed frontend response validation, a responsive MAD tenant lifecycle section and focused service/repository/contract tests.

## Important interpretation

`recordedActivityEventsLast24Hours` counts records already present in `tenant_activity_events`. OutboxWriter writes these records atomically with the corresponding outbox event; a separate projection consumer is not required for this write path. The count is still not a measure of all tenant activity unless every relevant domain mutation emits an outbox event. Tenant-registry counts are authoritative for the lifecycle fields they represent. The global time-window query currently has no dedicated `occurredAt`-leading index; performance must be measured and an additive migration/index added after the in-flight PLT-003 migration 0052 is reconciled.

## Acceptance still outstanding

- Verify migration 0039 is registered and applied in each target environment.
- Extend source-event coverage to tenant creation, activation, suspension, reactivation and retirement, including privileged platform-side tenant lifecycle operations that do not execute inside tenant context.
- Add an efficient global time-window index for the MAD activity aggregate after reconciling migration numbering with the in-flight PLT-003 migration 0052.
- Add onboarding stage/provisioning job state from the authoritative provisioning saga; do not infer completion from tenant status alone.
- Add replica-set HTTP acceptance for active-grant/MFA denial, aggregate correctness, audit atomicity and cross-tenant non-disclosure.
- Add MAD browser integration and accessible loading/empty/error/refresh behavior tests.
- Add metric freshness and collection-readiness visibility; never imply zero recorded events means zero activity.
- Add retention/TTL and index-performance review for the tenant activity projection.

MAD-002 remains **In progress** until these gates pass.
