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
