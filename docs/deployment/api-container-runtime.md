# ULMS API container runtime

## Scope

services/api/Dockerfile builds the NestJS/Fastify API from the repository's pinned pnpm workspace and creates a runtime image with production dependencies. The image listens on PORT (default 3001) and serves the API under /api.

The image health check calls GET /api/health/live. This is a process-liveness check only. Production readiness is separately exposed at GET /api/health/ready, which returns unavailable unless MongoDB is reachable and a trusted authentication resolver is configured.

## Required server-side configuration

At minimum, inject these values through the hosting platform's secret/configuration manager:

- MONGODB_URI: private MongoDB replica-set or sharded-cluster connection URI.
- MONGODB_DATABASE: ULMS database name (defaults to ulms).
- The OIDC API issuer, audience and JWKS settings consumed by the server authentication adapter.
- The API's allowed browser origins/CORS configuration, where configured by the deployment environment.

Never place MONGODB_URI, worker credentials, private signing keys or provider tokens in Vite variables, browser storage, the Docker image, or committed environment files. Use TLS and private network access to MongoDB.

## Release procedure

1. Build the image from a reviewed commit using docker build --file services/api/Dockerfile --tag ulms-api:<commit> ..
2. Scan and publish it to an approved container registry using a short-lived, least-privilege credential.
3. Deploy to a Node.js/container runtime with PORT and the server-side secrets configured.
4. Verify /api/health/live, then /api/health/ready. Readiness must not be bypassed when identity or database configuration is missing.
5. Run authenticated browser/API acceptance against a non-production tenant before promoting the release.
6. Keep the prior immutable image available for rollback. Database migrations remain a separate reviewed operation; the API container does not run migrations automatically.

## Outbox worker boundary

The same image contains services/api/dist/system-workers/outbox-worker.main.js. It is a bounded batch command, not a continuously polling daemon. A scheduler/job runner may invoke it with a separate worker identity and the required SYSTEM_WORKER_* environment settings. The worker must use its dedicated SYSTEM_WORKER_MONGODB_URI, not the API database URI. Do not configure it as an always-on service with a restart loop; continuous dispatch scheduling and runtime supervision require a separate verified worker service.

## Verification boundary

The container-build workflow verifies that the image can be assembled from the repository. It does not publish an image, connect a hosting account, configure secrets, run database migrations, or establish a live authenticated ULMS deployment. Those remain explicit deployment and lifecycle acceptance gates.
