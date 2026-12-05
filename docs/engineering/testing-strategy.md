# ULMS testing strategy

## Test layers
- **Unit:** pure business rules, validation, mapping and isolated components.
- **Integration:** service boundaries, MongoDB behavior, transactions, authorization and event persistence.
- **Contract:** REST/OpenAPI compatibility, webhook schemas, event contracts and SDK compatibility.
- **Tenant isolation:** positive and negative tests for cross-tenant reads, writes, references, jobs, exports, reports and event consumers.
- **Security:** authentication, RBAC/ABAC, MFA, privilege boundaries, input validation, secret handling and audit behavior.
- **Frontend:** component behavior, accessibility, responsive states and permission-aware navigation.
- **End-to-end:** critical university workflows from authenticated entry through durable state changes and audit evidence.
- **Resilience:** retries, idempotency, outbox replay, synchronization conflicts, backup/restore and failure recovery.

## Required quality gates
Every change runs relevant typechecking, tests and build. Security and dependency checks run in CI. The API workspace currently uses Node's built-in test runner for tenant isolation, authentication, RBAC/ABAC, MongoDB transaction boundaries, outbox writes and academic calendar validation. The suite includes a live MongoDB 7.0 replica-set transaction test and a Nest/Fastify HTTP integration test that exercises real authentication/tenant guards, the tenant-context interceptor and TenantMongoCollectionFactory against replica-set-backed tenant data. The PR #55 exact-head run passed 171 API tests with zero failures. High-risk workflows require integration and negative authorization tests. A green scaffold build does not certify production readiness.

## Test data
Use deterministic synthetic fixtures with explicit tenant identities. Keep test/demo datasets separate from production. Never use real student/staff records as fixtures.

## Evidence and status
Record the command/workflow, commit SHA, result and relevant artifact for each verified milestone. A skipped test is not a pass. Flaky tests must be tracked and resolved rather than silently ignored.
