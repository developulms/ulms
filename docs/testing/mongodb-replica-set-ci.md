# MongoDB replica-set CI topology

The ULMS CI integration environment must exercise a real multi-member MongoDB replica set, not a standalone server or a single-member replica set.

## Required topology

- MongoDB 7.0.
- Three voting data-bearing members on the CI runner: `127.0.0.1:27017`, `127.0.0.1:27018`, and `127.0.0.1:27019`.
- Exactly one elected primary and two secondaries before application tests begin.
- The integration URI lists all three members and sets `replicaSet=rs0`; it must not use `directConnection=true`, so the driver exercises normal replica-set discovery and selection.

## CI acceptance

The workflow waits for all three members to report the expected topology and prints replica-set status and container logs if election fails. The application integration suite receives the multi-host URI through `MONGODB_REPLICA_SET_TEST_URI`.

This CI topology verifies transaction-capable replica-set behavior and multi-member discovery. It does not by itself prove production failover, backup/restore, load, or disaster-recovery readiness; those remain separate acceptance gates.


## HTTP tenant-isolation acceptance

The API test suite includes `services/api/test/tenant-http-replica-set.test.cjs`. It starts a real NestJS/Fastify HTTP application with the production tenant-context guard, AsyncLocalStorage interceptor, MongoDB service and tenant-scoped collection factory. A test-only credential guard supplies two fixed, isolated test identities; it does not replace or claim to test the production OIDC/JWKS verifier.

Against the three-member replica set, the test creates tenant-owned documents over HTTP, verifies each tenant can read only its own records, rejects cross-tenant selection and missing credentials, exercises interleaved concurrent requests, and checks persisted tenant IDs directly in MongoDB. The test is skipped when `MONGODB_REPLICA_SET_TEST_URI` is absent, and runs in CI where that variable is configured.

This proves the HTTP tenant-context-to-MongoDB collection boundary under concurrent requests. It does not replace live OIDC provider acceptance, production load/failover tests, or the full institutional workflow acceptance suite.
