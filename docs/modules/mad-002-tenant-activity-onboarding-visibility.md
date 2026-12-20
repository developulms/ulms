# MAD-002 — Tenant activity and onboarding visibility

**Status:** In progress — aggregate tenant lifecycle visibility increment.

## Implemented in this increment

- Extends the existing authenticated MAD overview rather than creating a parallel dashboard endpoint.
- Reads bounded tenant-registry counts for total, provisioning, active, suspended and archived tenants.
- Reads tenants created during the preceding 24 hours.
- Reads the count of tenant activity events recorded in the existing tenant activity projection during the preceding 24 hours.
- Reuses the existing verified platform-admin principal, recent MFA step-up, active `audit.read` grant, transaction and integrity-protected audit record.
- Keeps the dashboard aggregate-only; no tenant names, identifiers, event payloads or personal data are exposed.
- Validates status subtotals against total tenants and rejects inconsistent or out-of-bound metrics.
- Adds typed frontend response validation, a responsive MAD tenant lifecycle section and focused service/repository/contract tests.

## Important interpretation

`recordedActivityEventsLast24Hours` counts only records already present in `tenant_activity_events`. It is not a measure of all tenant activity and must not be presented as one until the transactional outbox consumer/projection pipeline is wired, monitored and replay-tested. The tenant registry counts are authoritative for the fields they represent.

## Acceptance still outstanding

- Verify migration 0039 is registered and applied in each target environment.
- Implement/verify the tenant activity outbox consumer, idempotency, checkpointing, retry and dead-letter/replay.
- Add source event coverage for tenant creation, activation, suspension, reactivation and retirement.
- Add onboarding stage/provisioning job state from the authoritative provisioning saga; do not infer completion from tenant status alone.
- Add replica-set HTTP acceptance for active-grant/MFA denial, aggregate correctness, audit atomicity and cross-tenant non-disclosure.
- Add MAD browser integration and accessible loading/empty/error/refresh behavior tests.
- Add metric freshness, projection lag and collection-readiness visibility; never imply zero events means zero activity.
- Add retention/TTL and index-performance review for the tenant activity projection.

MAD-002 remains **In progress** until these gates pass.
