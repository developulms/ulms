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

The API test suite already contains live HTTP-to-MongoDB tenant-isolation coverage. The CI run for PR #172 reported passing tests named:

- `guarded Fastify HTTP requests isolate tenant reads and writes against a live MongoDB replica set`
- `academic calendar and organization HTTP APIs enforce real tenant isolation on MongoDB replica set`
- `MongoDB replica-set transactions commit and roll back against a live server`

These tests exercise the production tenant guard/interceptor and real MongoDB replica-set persistence. The first HTTP test covers request-level isolation; the academic API test covers actual domain endpoints. The three-member topology now strengthens the shared environment used by these tests. The redundant test file introduced during this pass was removed after CI exposed that equivalent integration coverage already exists; the existing passing tests remain the source of truth.

The HTTP tests use test credentials/test identity providers rather than a live institutional OIDC provider. Live OIDC/JWKS provider acceptance, production load/failover, backup/restore, and the full institutional workflow acceptance suite remain separate gates.
