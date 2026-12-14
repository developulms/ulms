# MAD API readiness fallback — Phase 201

## Finding
The MAD frontend requests the authenticated `/platform/mad/overview` endpoint and validates its aggregate response. The current backend platform-admin module does not register a MAD overview controller or route. A missing route therefore surfaced as a generic HTTP failure even though the implementation blocker is known.

## Change
- Detect HTTP 404 explicitly and explain that the MAD overview API is not registered in the current backend release.
- Keep the dashboard fail-closed: no fabricated tenant, service, resource, financial or alert metrics are rendered.
- Preserve the existing OIDC administrator session, recent MFA/authorization requirement, no-store request behavior, response validation and read-only interface.
- Add regression coverage for the missing-route message.

## Remaining backend dependency
Implement and test the authenticated platform MAD aggregate endpoint with tenant-safe aggregation, recent MFA step-up, database readiness, audit/read observability and validated generated-at/count fields before the dashboard can display operational metrics.

## Scope
Frontend readiness and error-state accuracy only. This does not claim MAD operational completion or change canonical 91-module status.
