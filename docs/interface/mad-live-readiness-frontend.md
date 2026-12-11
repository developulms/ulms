# MAD live readiness frontend slice

## Delivered UI behavior

The Master Admin Dashboard now calls the existing public API health endpoints:

- `GET /health/live` reports process liveness.
- `GET /health/ready` reports whether MongoDB and the trusted authentication provider are ready.

The screen validates the readiness response shape before displaying dependency status, reports unavailable/not-ready states, timestamps the most recent check, supports explicit refresh, aborts in-flight requests when the view changes, and never substitutes fabricated metrics.

## Deliberate scope boundary

These endpoints do not provide tenant onboarding progress, usage, latency percentiles, historical uptime, infrastructure capacity, financial operations or alert history. Those dashboard sections remain visibly marked as not connected until authoritative telemetry services and API contracts exist. A successful health check is not a claim that the whole platform is production-ready.

## Verification

The change is subject to the repository's existing frozen-lockfile install, TypeScript typecheck, production build, PWA artifact verification, test suite, CodeQL, dependency review and repository governance checks.
